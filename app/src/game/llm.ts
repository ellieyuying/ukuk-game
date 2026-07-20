// Thin LLM client. Talks to the dev-server proxy (/api/chat), which injects the
// relay key and forwards to the OpenAI-compatible endpoint. We force the
// emit_frame tool so each turn returns a structured frame.

import { EMIT_FRAME_TOOL } from './frameTool'
import { parseToolArgs } from './parseToolArgs'

export const MODEL = 'claude-sonnet-5'

export type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }

export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface LlmFrameResult {
  /** raw parsed tool-call arguments (candidate frame, pre-validation) */
  args: unknown
  /** the assistant message to push into history */
  assistant: ChatMessage
  /** id to answer with a tool message so the next turn is a valid conversation */
  toolCallId: string
}

/** Call the model, forcing a single emit_frame tool call, and parse its arguments. */
export async function callFrame(messages: ChatMessage[], signal?: AbortSignal): Promise<LlmFrameResult> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-site-pass': sessionStorage.getItem('ukuk_pass') ?? '',
    },
    signal,
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1200,
      temperature: 0.7,
      messages,
      tools: [EMIT_FRAME_TOOL],
      tool_choice: { type: 'function', function: { name: 'emit_frame' } },
    }),
  })

  const text = await res.text()
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 300)}`)
  }

  // The relay reports quota/auth problems as an `error` object — sometimes with a
  // non-2xx status, sometimes alongside 200. Surface its message either way, or a
  // missing tool call downstream reads as a model failure when it is a billing one.
  const upstreamError = data?.error?.message ?? data?.error
  if (upstreamError) {
    throw new Error(`LLM request failed (${res.status}): ${String(upstreamError).slice(0, 300)}`)
  }
  if (!res.ok) {
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 300)}`)
  }

  const choice = data?.choices?.[0]?.message
  const call: ToolCall | undefined = choice?.tool_calls?.[0]
  if (!call) {
    throw new Error('LLM did not return a tool call')
  }

  let args: unknown
  try {
    args = parseToolArgs(call.function.arguments)
  } catch {
    throw new Error(`LLM returned unparseable tool arguments: ${call.function.arguments.slice(0, 200)}`)
  }

  return {
    args,
    assistant: { role: 'assistant', content: choice.content ?? null, tool_calls: [call] },
    toolCallId: call.id,
  }
}
