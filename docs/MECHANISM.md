# ukuk 机制说明

这份文档讲清楚 ukuk 的三件核心事:**知识库(KB)**、**护栏(FOL-lite)**,以及它们**如何结合、长出一个个小游戏**。最后一节讲这套机制的**可拓展性**——换一个知识库(比如化学),它就能变成另一个学科的学习工具。

> 一句话预告:**游戏机制、护栏、引擎都是"学科无关"的;真正和"英语短语"绑定的,只有知识库本身。所以换掉 KB,整套东西就能迁移到别的领域。**

---

## 0. 核心思想:环境是魔法,内容是知识

大模型很擅长"编"——编剧情、编玩法、编花样,让每次体验都新鲜。但它**不擅长"记准事实"**:它可能把一个词的释义写错、把 CEFR 等级标错、编一个根本不存在的短语。

ukuk 的做法是把这两件事**彻底分开**:

- **魔法(环境)交给模型**:游戏的场景、叙事、选项、弹窗话术、这一局的走向——随便编,越有创意越好。
- **知识(事实)锁进 KB**:每个词的拼写 / 释义 / 例句 / 等级,只从一个**冻结的知识库**里按 `id` 取出来渲染。模型**碰不到**这些字段,自然也错不了。

护栏(FOL-lite)就是保证这条边界不被越过的那道确定性检查。

---

## 1. 知识库(KB)

### 1.1 它是什么

`app/public/kb.json` 是一个**冻结的、只读的**事实库。当前版本由 [English Vocabulary Profile (EVP)](https://www.englishprofile.org/) 的 CEFR 词库整理而来,共 **14,633 个义项**。

每一条 = 一个"义项"(一个词的一个意思),结构如下:

```json
{
  "id": "pick-up-sth-or-pick-sth-up-b2",   // 稳定、唯一的引用键
  "word": "pick up",                        // 主词
  "words": ["pick"],                        // 该义项归属的所有词(短语会挂在多个词下)
  "pos": "phrasal verb",                    // 词性
  "entry": "pick up sth or pick sth up",    // 词条原文(可能带 sth/sb 或义项标记)
  "gram": null,                             // 语法标签
  "cefr": "B2",                             // CEFR 等级 A1–C2
  "definition": "to learn a new skill or language by practising it...",
  "examples": ["She picked up a few words of Greek..."]
}
```

**关键点是那个 `id`**:它是模型与事实之间**唯一的接口**。模型永远只说"我要用 `pick-up-sth-or-pick-sth-up-b2` 这一条",前端再拿这个 id 去 KB 里查出全部字段来渲染。

### 1.2 它从哪来

```
EVP词汇资源.xlsx  ──(scripts/build_kb.py:清洗/去重/生成稳定id)──▶  app/public/kb.json
```

`build_kb.py` 做的事:读源表 → 清洗(去掉 `(IDIOM)` 这类元数据标签、丢弃脏等级)→ 合并重复义项 → 给每条生成稳定 `id` → 建索引(按等级 / 词性)。**这是一次性离线步骤**,产物冻结进仓库。

### 1.3 前端怎么用它(`app/src/game/kb.ts`)

`Kb` 类把 kb.json 装进内存,提供两类能力:

- **按 id 查**:`kb.get(id)` / `kb.has(id)` / `kb.ids()` —— 渲染词卡、护栏校验都靠它。
- **抽样选词**:`kb.sample({ count, levels, pos, contains })` —— 给 LLM 准备"菜单"(见 §3)。

**这两类能力就是 KB 的全部对外接口。** 换任何一个学科的 KB,只要能提供"按 id 查"和"抽样",上层机制不用动。

---

## 2. 护栏(FOL-lite)

FOL-lite = 一组**确定性规则**,在每一帧渲染**之前**跑一遍,不调用任何模型(所以叫 "lite" 的一阶逻辑校验)。它的职责:**任何要显示给用户的知识,必须来自 KB,而不是模型现编的。**

### 2.1 帧协议(`app/src/game/types.ts`)

所有 AI 游戏/弹窗,模型每一"帧"都只能通过一个固定结构的工具调用输出:

```ts
interface Frame {
  scene: string              // 一句场景描述
  narration: string          // 叙事/提示正文
  buttons: {id,label,action}[]  // 选项
  input?: {placeholder,action} | null  // 可选文本输入
  reveal_vocab_ids: string[] // ★ 只能是 KB 里的 id ★
  state: object              // 更新后的游戏状态快照
  status: 'playing'|'win'|'lose'
}
```

注意:**帧里没有任何"释义/例句/等级"字段**。模型想让用户看到某个词,唯一的办法是把它的 `id` 放进 `reveal_vocab_ids`——文本由前端渲染。用工具调用(tool calling)强制这个结构合法(`app/src/game/frameTool.ts`)。

### 2.2 校验规则(`app/src/game/validate.ts` + `app/src/narrative/engine.ts`)

每帧渲染前,`validateFrame()` 依次检查:

1. **严格 schema**:只允许出现帧协议里的字段。这一条挡住模型"偷偷夹带"一个 `definitions` 字段来塞自编释义。
2. **事实锚定(最关键)**:`∀ id ∈ reveal_vocab_ids : id ∈ KB`。出现一个 KB 里没有的 id(模型幻觉),整帧**作废**。
3. **结构合法**:`status` 是合法枚举;每个按钮有非空 id/label/action、id 不重复;`playing` 帧至少要有一个可交互项;`state` 是对象;`input` 结构合法。
4. **(叙事游戏可选)短语确实被"用"出来了**:`requirePhraseInNarration` 打开时,要求每个被 reveal 的短语**逐字出现在叙事文本里**(`phraseAppears()`),否则作废——防止"亮了张卡但故事里根本没用到它"。

任何一条不过 → 把错误原因回给模型,**打回重新生成一次**;再不过就报错。

### 2.3 另外两道保险

- **渲染只认 id**:词卡组件(`app/src/components/WordCard.tsx`)**只接受一个 KB entry**,所有字段都从它取。就算模型在 `narration` 里瞎写一句"释义",前端也不会把它当事实卡渲染。
- **状态显式传递**:每帧把真实的 `gameState` 快照回传给模型(`app/src/narrative/engine.ts` 的 `step()`),模型返回更新后的 state,前端采纳为下一帧的真相。**从不假设模型"记得"上一帧**——这是防上下文漂移的核心。

> 一句话:**模型物理上碰不到事实,所以物理上错不了事实。** 魔法来自现场生成,可信来自"事实碰不到模型"。

---

## 3. KB + 护栏,如何"长出"小游戏

ukuk 有**两条产线**,共享同一个 KB 和同一套"事实锚定"原则,但生成方式不同。

### 产线 A:手写确定性引擎 + 事件触发

**用途**:2048、五子、消消乐、钓鱼、划船、餐厅这类"玩法固定、手感要好"的休闲游戏。**不调用 LLM**,纯代码、即时。

**怎么和 KB 结合**:每个游戏在 `app/src/games/registry.ts` 里挂一张**"游戏时刻 → KB短语id"映射表**:

```ts
{
  id: 'g2048', mount: mount2048,
  events: {
    'add-up':          'add-up-sth-or-add-sth-up-b1',
    'again-and-again': 'again-and-again-b1',
    'a-narrow-escape': 'a-narrow-escape-c2',   // 快堆满又险险消掉
    'build-up':        'build-sth-up-or-build-up-sth-c1',
    'pile-up':         'pile-up-b2',           // 堵死
  },
}
```

引擎在**某个游戏时刻**调 `ctx.trigger('a-narrow-escape')`;宿主(`app/src/components/GameHost.tsx`)查表拿到 id,再按 id 从 KB 渲染词卡,弹进右侧「本局收集」区。**护栏在这里天然成立**:引擎只知道事件名,事实全由 KB 按 id 提供,`GameHost` 会验证 `kb.has(id)`。

> 设计巧思:游戏的**核心动作本身**就映射一个短语(2048 合并=`add up`,五子连线=`line up`,消消乐清版=`clear up`)。你在做那个动作,就在"用"那个词。

### 产线 B:LLM 叙事帧引擎(config 驱动)

**用途**:人生重开、火星文、情景对话,以及中奖/漂流瓶/客服/黄历这些"活弹窗"。**每一帧都由模型现场生成。**

**一个通用引擎(`app/src/narrative/engine.ts`),换一份 config 就是一个新游戏**:

```ts
interface NarrativeConfig {
  systemPrompt: string          // 这个游戏是什么、怎么玩、怎么守规矩
  initialState: GameState       // 初始状态(分数、回合、场景…)
  buildMenu: (kb) => KbEntry[]  // 从 KB 抽一批候选词,喂给模型当"菜单"
  openingInstruction: string    // 开局帧要干什么
  requirePhraseInNarration?: boolean
}
```

**一帧的完整数据流**:

```
玩家点一个按钮
  │
  ▼
NarrativeSession.step(event)
  · 把 {事件 + 当前 gameState 快照} 追加进对话        ← 状态显式传递
  │
  ▼
callFrame() → /api/chat 代理 → 中转站 → claude-sonnet-5
  · 强制走 emit_frame 工具,返回结构化帧 JSON
  │
  ▼
validateFrame() + 短语嵌入检查                        ← FOL-lite 护栏
  · 每个 reveal_vocab_id 是否 ∈ KB?
  · 结构是否合法?短语是否真嵌进了叙事?
  ├─ 不过 → 把错误回给模型,重生成一次
  └─ 过  → 采纳这一帧
  │
  ▼
前端渲染:scene / narration / buttons,
  reveal_vocab_ids 里的每个 id → 按 id 从 KB 渲染词卡
  · 模型写的只有故事;词卡的事实全来自 KB
```

开局时,引擎用 `buildMenu(kb)` 从 KB 抽一批候选(比如 24 个动词短语),连同 system prompt 一起给模型;**模型只能从这个菜单的 id 里挑**。之后每帧,菜单一直在对话历史里,模型据此选词、编故事。

> 举例(人生重开一帧):模型收到"上一帧玩家选了『在家躲着』+ 当前属性快照",返回一帧:narration = "你把自己关在房间里养伤,烦恼真的开始 **pile up**……",reveal_vocab_ids = `['pile-up-b2']`,state = 更新后的属性。护栏校验:`pile-up-b2` 在 KB 里 ✓,"pile up" 确实出现在叙事里 ✓ → 通过 → 前端渲染这段中文 + 一张 `pile up` 的 EVP 词卡。

### 两条产线的对照

| | 产线 A(手写引擎) | 产线 B(LLM 叙事) |
|---|---|---|
| 玩法 | 代码写死,确定性 | 模型现场生成,每局不同 |
| 何时出词 | 触发某个"游戏时刻" | 帧里 reveal 某个 id |
| LLM 参与 | 不参与 | 全程 |
| 事实来源 | KB 按 id(`ctx.trigger`) | KB 按 id(`reveal_vocab_ids`) |
| 护栏 | `kb.has(id)` | 完整 FOL-lite + 状态传递 |

**共同点**:游戏形式可以千变万化,但**没有任何一个字的知识是模型现编的**。

---

## 4. 可拓展性:换一个 KB,就是另一个学科的学习工具

这是整套设计里最值钱的部分。回头看会发现:**引擎、护栏、帧协议、叙事框架——全都不认识"英语"这三个字。** 它们只认识一个抽象的 KB:一堆有稳定 `id`、能按 id 查、能抽样的"知识条目"。

所以,**把 EVP 词库换成任意一个"结构化知识库",ukuk 就变成那个领域的学习工具。**

### 4.1 换 KB 需要改什么(很少)

| 要改 | 说明 |
|---|---|
| **KB 数据本身** | 提供一个 `kb.json`:每条一个知识点,有稳定 `id` + 若干字段 |
| **词卡渲染字段** | `WordCard` 展示哪些字段(英语是"释义/例句/等级";化学可能是"名称/结构式/性质") |
| **选词器 `buildMenu`** | 按什么维度抽样(英语按 CEFR/词性;化学按"元素/反应/难度") |
| **prompt 的领域措辞** | system prompt 里"这是个教英语短语的游戏" → "教化学反应的游戏" |
| **事件→知识点映射** | 手写游戏里,把游戏时刻映射到该领域的知识点 id |

**不用改的**:帧协议、FOL-lite 校验器、叙事帧引擎、状态传递、弹窗系统、门户、密码门、部署——**这些都是领域无关的地基**。

### 4.2 举例:化学 KB

假设 `kb.json` 里每条是一个化学知识点:

```json
{ "id": "reaction-neutralization-acid-base",
  "name": "中和反应", "level": "初中",
  "definition": "酸与碱反应生成盐和水",
  "equation": "HCl + NaOH → NaCl + H₂O",
  "example": "胃酸过多时服用氢氧化铝中和" }
```

同一批引擎能长出:

| 现有游戏 | 换成化学后 | 触发/机制 |
|---|---|---|
| 🔢 2048 合成 | **化合物合成**:合并元素/基团凑成化合物 | 合出 H₂O → 触发"化合反应"知识点 |
| 🍬 消消乐 | **配平消除**:消掉配平的项 | 一次消一大片 → "系数""摩尔比"概念 |
| ⚫ 五子连珠 | **元素周期表连珠**:同族/同周期连线 | 连成一族 → 该族性质知识点 |
| 🎲 人生重开 | **实验室模拟**:每步选一个操作,触发对应反应/安全知识 | 选错试剂 → "危险反应"知识卡 + 数值(安全/进度)变化 |
| 🗣️ 情景对话 | **化学侦探/问诊**:根据现象推断物质 | 场景里带出"焰色反应""沉淀"等概念 |
| 👽 火星文 | **打乱的化学方程式**:认出被打乱的反应式 | 识别正确方程式 → 亮知识卡 |

护栏照旧:模型只能引用化学 KB 里的知识点 `id`,方程式/性质/定义全由前端按 id 从 KB 渲染,**模型不会把方程式配错、把性质说反**——因为它根本碰不到这些字段。

### 4.3 更多领域

只要能整理成"有 id 的结构化知识点",都能套:

- **历史**:事件/人物/条约(时间线连珠、人生重开=历史人物一生、情景对话=穿越问答)
- **编程/算法**:概念/复杂度/数据结构(单步 trace、bug 猎手、算法拼图)
- **医学/生物**:术语/通路/器官(配对、诊断情景、通路连珠)
- **地理**:国家/首都/地形;**法律**:法条/案例;**数学**:定理/公式……
- **语言类**:换成日语、法语词库,直接就是另一门语言的 ukuk。

### 4.4 还能往哪走(更远的可能)

- **多模态词卡**:KB 字段带图片/结构式/公式(化学结构、地图、显微图),词卡直接渲染。
- **真实学习评测**:游戏里每一步操作本来就可以记成一条证据 `{答对, 用了几次提示, 用时}`(引擎里已有雏形)。汇总起来 = 一份**学习分析**,能反过来做**自适应难度**(按掌握度调 KB 抽样的难度)。
- **教师/家长出题**:上传自己的 KB(一张 CSV),就有了一套围绕自己教材的小游戏门户。
- **同一个 KB,多种"课"**:同一份化学 KB,既能开"合成课"(2048),又能开"方程式课"(火星文),还能开"实验安全课"(人生重开)——一库多游戏。

---

## 5. 诚实的边界

- **叙事里的用词可能有语义偏差**:产线 B 里,模型是"用"知识点来编故事(比如把某短语嵌进句子)。事实字段(释义/等级)是钉死的,但"这个词在这个语境里用得对不对"是软约束——我们靠给模型菜单里的释义来锚定,并让 FOL-lite 检查它至少**真的出现**了,但没法 100% 保证语境完全贴切。产线 A(手写触发)没有这个问题。
- **成本与延迟**:产线 B 每帧一次模型调用(约 6–8 秒);公开部署要注意 key 的消费(见部署文档的密码门 + 消费上限)。
- **KB 覆盖度**:游戏能教什么,取决于 KB 里有什么。EVP 没有的短语(如 `reel in`),就映射不到——换 KB 时同理,先看知识点够不够。

---

## 附:关键代码位置

| 模块 | 文件 |
|---|---|
| KB 加载 / 抽样 / 按 id 查 | `app/src/game/kb.ts` |
| 帧协议类型 | `app/src/game/types.ts` |
| FOL-lite 校验器 | `app/src/game/validate.ts` |
| emit_frame 工具定义 | `app/src/game/frameTool.ts` |
| LLM 客户端(强制工具调用) | `app/src/game/llm.ts` |
| 通用叙事帧引擎(状态传递/重生成) | `app/src/narrative/engine.ts` |
| 叙事游戏渲染器 | `app/src/narrative/NarrativeGame.tsx` |
| 各 AI 游戏/弹窗的 config | `app/src/games/configs/` |
| 手写游戏引擎 | `app/src/games/engines/` |
| 游戏目录(事件→短语映射) | `app/src/games/registry.ts` |
| 词卡(只按 KB entry 渲染) | `app/src/components/WordCard.tsx` |
| 游戏宿主(事件→收集词卡) | `app/src/components/GameHost.tsx` |
| KB 构建脚本 | `scripts/build_kb.py` |
