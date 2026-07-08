# ukuk · 我们可以在4399里学习吗？

每个游戏的核心动作对应一个英语短语——玩的过程本身就是在接触和使用这个短语。短语的拼写、释义、例句、CEFR 等级都取自EVP语料库（English vocabulary profile）,玩法和风格则由大模型随机生成渲染。

![ukuk 门户首页](screenshots/portal.png)

---

## 基本思路

**ukuk游戏门户像 4399 一样，有着众多不同玩法的小游戏和有趣的交互选项;有的游戏模仿现有的经典小游戏、有的则是大模型与玩家即兴交互创作;无论游戏内还是游戏外，玩家和界面的每一次交互，都可能得到一份短语“礼包”，体验沉浸而自由的短语学习。
游戏形式可以天马行空,但内置的知识（词汇的拼写/释义/例句/等级等）均来自 可靠的EVP知识库,由前端按 `id` 渲染。**

---

## 玩法:一边玩,一边"收集"单词

- 满屏古早小游戏，点开即玩。
- **经典游戏**(2048、五子、消消乐……):玩的过程里,不同"时刻"会触发不同短语。
  比如一局 2048:第一次合并 → `add up`,同方向连按很多次 → `again and again`,
  快堆满又险险消掉 → `a narrow escape`,合出 128 → `build up`……
  触发的短语会一张张弹进游戏右侧的「🎁 本局收集」区。**越会玩,收得越多。**
- **AI 叙事游戏**(人生重开、火星文、情景对话):大模型现场编剧情/关卡,
  把目标短语自然织进去,每次都不一样。
- **无厘头门户**:进站迎面飘来一个「中奖弹窗」;右下角有漂流瓶、在线客服、今日运势;
  "登录/收藏/换肤"，这些按钮内置随机生成的短语彩蛋，在搞怪中教点知识。

---

## 游戏一览

| 游戏 | 类型 | 玩法 | embody 的短语(部分) |
|---|---|---|---|
| 🔢 2048 | 手写 | 合并数字 | add up · again and again · a narrow escape · build up · pile up |
| ⚫ 五子连珠 | 手写 | 对战 AI 连五子 | take turns · in a row · neck and neck · line up |
| 🍬 开心消消乐 | 手写 | 三连消除清版 | one after another · all at once · bit by bit · clear up |
| 🎣 词海钓鱼 | 手写 | 点鱼捞词 | so far so good · one after another · pick up |
| 🚣 疯狂划船 | 手写 | 一桨桨划到岸 | keep on · again and again · carry on |
| 🍜 美食餐厅(叠叠乐) | 手写 | 叠美食、堆够就上菜 | pile up · fill up · hand out · run out |
| 🎲 人生重开模拟器 | AI | 随机人生 + 选择 + 数值 | 每局现编,一生学 6 个短语 |
| 👽 火星文猜猜猜 | AI | 认出被打乱的乱码句 | 乱序错字梗,识别短语 |
| 🗣️ 情景对话 | AI | 点餐/问路/面试角色扮演 | 场景里自然用出短语 |
| 🎉 中奖 / 🍾 漂流瓶 / 💬 客服 / 🔮 黄历 | AI 弹窗 | 现场即兴的上网小窗口 | 话术/剧情里藏短语 |

---

## 架构:两类游戏,一条护栏

### 1. 冻结知识库(KB, knowledge base)——唯一的事实来源

`app/public/kb.json` 由 [English Vocabulary Profile (EVP)](https://www.englishprofile.org/) 的 CEFR 词库整理而来,
**14,633 个义项**,每条含:拼写 / 词性 / CEFR 等级(A1–C2)/ 英文释义 / 例句,并有稳定 `id`。
由 `scripts/build_kb.py` 从 `EVP词汇资源.xlsx` 生成。

### 2. 两类游戏

- **经典游戏确定性引擎**(`app/src/games/engines/`):真正能玩的休闲游戏,纯代码、即时、无 AI。
  每个引擎挂一张 `事件 → 短语id` 映射表(`GameDef.events`),在某个游戏时刻调 `ctx.trigger('add-up')`,
  前端就把对应短语的卡片弹出来。
- **AI 叙事帧引擎**(`app/src/narrative/`):一个 config 驱动的通用引擎。每一"帧"由模型返回结构化 JSON
  (`scene / narration / buttons / input / reveal_vocab_ids / state / status`),前端渲染、玩家操作、循环。
  换一份 system prompt 就是一个新游戏 / 新弹窗(人生重开、火星文、对话、中奖、漂流瓶、客服、黄历等都是如此)。

### 3. 护栏(FOL-lite)

- 模型**只能输出 KB 里的短语 `id`**(`reveal_vocab_ids`),绝不自己写释义/例句/等级。
- 前端**只按 `id` 从 KB 渲染**词汇事实;模型写的只是故事/环境。
- 每一帧渲染前跑一遍确定性校验(**FOL-lite**):
  `∀ id ∈ reveal_vocab_ids : id ∈ KB`,结构合法、短语确实嵌进了叙事……不合格就打回重生成。
- 状态**显式传递**:每帧把真实 `gameState` 快照回传给模型,不靠它"记得"上一帧。

灵感来源:[VibeOS]的"LLM 当后端逐帧生成 UI",与 GamED.AI 的
mechanic-contract / quality-gate 校验思路。

---

## 技术栈

- **Vite + React 19 + TypeScript**
- **LLM**:通过 OpenAI 兼容中转接口调用(默认 `claude-sonnet-5`)。
  调用由 **Vite dev-server 代理**转发,API key 只留在 node 进程侧(`app/.env`),
  **不进浏览器、不进仓库**,也避免 CORS。
- 结构化输出用 **tool calling** 强制帧 JSON 合法。

---

## 本地运行

**前置**:Node.js 20.19+ / 22.12+,一个 OpenAI 兼容接口的 API key。

```bash
cd app
npm install

# 配置密钥(不会被提交)
cp .env.example .env
#   RELAY_API_KEY=你的key
#   RELAY_BASE_URL=https://<你的 openai 兼容接口>/v1

npm run dev
# 打开 http://localhost:5173
```

**重建知识库**(可选,改了 xlsx 后):

```bash
python scripts/build_kb.py          # 生成 scripts/out/kb.json
cp scripts/out/kb.json app/public/kb.json
```

---

## 目录结构

```
app/
  public/kb.json           # 冻结的 EVP 知识库(应用运行时按 id 查)
  src/
    game/                  # KB 加载器、帧类型、FOL-lite 校验器、LLM 客户端
    games/
      engines/             # 手写游戏引擎(2048/五子/消消乐/钓鱼/划船/餐厅)
      configs/             # AI 游戏/弹窗的 system prompt(人生/火星文/对话/中奖/漂流瓶/客服/黄历)
      registry.ts          # 游戏目录(事件→短语映射)
    narrative/             # 通用叙事帧引擎 + 渲染器
    components/            # 门户、游戏容器、词卡、弹窗窗框、彩蛋
scripts/build_kb.py        # 从 EVP词汇资源.xlsx 生成 kb.json
EVP词汇资源.xlsx           # 知识库源数据
```

---

## 致谢

- 词汇数据:**English Vocabulary Profile (EVP)** — 基于 CEFR 的词义分级词库。
- 灵感:**VibeOS**(LLM 当后端逐帧生成 UI)、**GamED.AI**(契约/校验/组件复用)、以及爱玩游戏的我们。

---

*这是一个探索性 demo:用"保证事实 + 现场生成"的方式,把背单词做成一件想一直玩下去的事。*
