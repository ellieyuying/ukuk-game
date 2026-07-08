// The OpenAI-style tool that forces the LLM to emit exactly one frame per turn.
// We call it with tool_choice fixed to this function, so every turn returns
// structured JSON matching the frame schema (§3.2). Facts still get re-checked
// by FOL-lite afterwards — the schema constrains shape, the validator guards truth.

export const EMIT_FRAME_TOOL = {
  type: 'function' as const,
  function: {
    name: 'emit_frame',
    description:
      'Emit exactly one game frame to render. This is the ONLY way to respond. ' +
      'Never write vocabulary spellings, definitions, examples, or CEFR levels in ' +
      'scene/narration/buttons — reference vocabulary only by KB id in reveal_vocab_ids; ' +
      'the frontend renders all vocab facts from the KB by id.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        scene: { type: 'string', description: 'one-line description of the current screen/layout' },
        narration: { type: 'string', description: 'short narration/prompt text shown to the player' },
        buttons: {
          type: 'array',
          description: 'the choices to render (may be empty if using input)',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              id: { type: 'string' },
              label: { type: 'string' },
              action: { type: 'string', description: 'semantic marker you will read back next turn' },
            },
            required: ['id', 'label', 'action'],
          },
        },
        reveal_vocab_ids: {
          type: 'array',
          description: 'KB ids of EVERY vocab item this frame references. Ids only — no text.',
          items: { type: 'string' },
        },
        input: {
          type: ['object', 'null'],
          description: 'optional free-text input for spelling/production; null if not needed',
          additionalProperties: false,
          properties: {
            placeholder: { type: 'string' },
            action: { type: 'string' },
          },
          required: ['placeholder', 'action'],
        },
        state: {
          type: 'object',
          description:
            'updated game state snapshot (score, round, maxRounds, mechanic, targetLevel, ' +
            'and challengeId = the KB id currently being asked as a masked clue, if any).',
          additionalProperties: true,
        },
        status: { type: 'string', enum: ['playing', 'win', 'lose'] },
      },
      required: ['scene', 'narration', 'buttons', 'reveal_vocab_ids', 'state', 'status'],
    },
  },
}
