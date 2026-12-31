# 项目 Agent 指南：快乐学英语（en-tutor）

## 项目定位

面向 5 岁儿童零基础英语闯关学习应用，iPad **横屏**使用（PWA），参考多邻国式点击闯关。
当前按循序渐进顺序排列：U1「字母乐园」→ U2「单词主题乐园」→ U3「拼读与开口说」→
U4「进阶词汇」→ U5「生活单词」及「家庭成员」「我的家」「生活用品」「动作与心情」四个扩展单元 →
U6「句子进阶」→ U15「人称与日常」→ U16「日常小句」→
U9/U10 美食、U11/U12 动物、U13/U14 身边物品（单词-句子交替）→
U7「小故事阅读」→ U8「半年总复习」，累计 200 个单词；原「拼读进阶」单元已移除。

## 技术栈与命令

- Vite 8 + Vue 3（Composition API + TypeScript）+ vue-router 5（hash 模式）
- 测试：Vitest 4（jsdom）+ @vue/test-utils
- 离线：vite-plugin-pwa（Service Worker 预缓存，含 `mp3`）
- 朗读：预生成神经语音（Edge TTS，离线 mp3）优先，浏览器 `speechSynthesis` 兜底；
  音效：Web Audio 合成，无音频文件

```powershell
npm install
npm run dev      # http://localhost:26121
npm test         # 全部单测，提交前必须全绿
npm run build    # 产出 dist/（含 manifest、sw.js）
npm run preview  # 构建产物预览
npm run voice    # 重新生成离线朗读音频（需 pip install edge-tts，生成时联网）
```

## 目录结构

```
src/
  content/units.json     关卡数据（唯一扩容入口）
  content/prompts.json   英文引导语与中文解释（必须成对维护）
  content/voice-map.json 朗读文本 → 音频映射（由脚本生成，禁止手改）
  types/content.ts       内容类型定义
  composables/           useProgress / useSpeech / useTTS / useVoiceSetting / useAudio
  components/            题型与视觉组件
  views/                 HomeView(地图) LevelView(答题) ResultView(结算) SettingsView(设置)
  utils/                 shuffle / stars
public/
  emoji/                 本地 Twemoji SVG（CC-BY 4.0）
  voice/                 预生成神经语音 mp3（由脚本生成）
  icon*.png              PWA 图标（由 scripts/make-icons.mjs 生成）
scripts/                 make_voice.py / download-emoji.mjs / make-icons.mjs
tests/                   单测
docs/                    设计文档与实施计划（纳入 git 版本控制）
```

## 硬性约定

1. **中文**：UI 文案、代码注释、commit message 全部中文
2. **Commit**：`type(scope): 中文摘要`，scope 用真实模块小写英文；一个 commit 只讲一个主题
3. **`docs/` 纳入 Git 提交**；不要删除其中的设计文档与计划
4. **iPad 横屏**：无 hover 依赖、点击区 ≥ 80px
5. **儿童体验**：答错不扣分、不出现惩罚性文案；关卡结束文案固定为
   `学完啦！休息一会儿吧 👋`
6. **进度**：localStorage key `en-tutor-progress-v1`；解锁为线性链（上一关 ≥1 星解锁下一关）；
   设置页可手动恢复，勾选不得降低已有星级
7. **测试**：新增逻辑必须有单测；`npm test` 全绿才算完成；视觉组件可用挂载冒烟测试
8. **素材**：运行时不得依赖网络图片；缺少插图时可从任何开放平台 / 免费图库下载到
   `public/` 或 `src/assets/` 本地使用。必须确认许可允许使用：CC-BY 等需要署名的素材在
   `public/credits.html` 署名，CC0 / 公共领域素材也建议注明来源。
9. **双语引导（强制）**：任何英文引导语/指令后面必须紧跟同一含义的中文解释，二者成对写入
   `src/content/prompts.json` 的 `en` / `zh`；引导语**只在屏幕显示、不朗读**（对应 mp3 已删除）。
10. **词汇先行（强制）**：后续单元句子中出现的内容词，必须先在更靠前的单词单元里作为
    `image-pick` / `phonics-blend` / `digraph-pick` 的答案学过；`tests/content.test.ts` 的
    「词汇先行校验」会自动检查。

## 如何扩展新单元（最重要）

只允许通过数据扩容，**不改 UI 代码**：

1. 在 `src/content/units.json` 中把目标单元的 `status` 改为 `active`，填入 `levels`
2. 每关 4–6 题，题目类型见 `src/types/content.ts`
3. 解锁链、地图、设置页、结算页会自动接入
4. 若新增/修改字母题朗读文本，重跑 `npm run voice`；引导语文案只用于屏幕显示，无需生成音频

已支持题型：

| type | 说明 | 字段 |
|---|---|---|
| `letter-pick` | 听音选字母 | `speak`、`options[4]`、`answer` |
| `match-pairs` | 大小写配对 | `pairs[4]`（左右各 4 个） |
| `image-pick` | 听音选图 | `speak`、`phonics?`、`options[4]{word,src,alt,phonetic}`、`answer` |
| `phonics-blend` | 拼读合成：听 3 个音块再合起来，选对应图 | `speak`、`sounds[3]{ipa,say}`、`options[4]`、`answer` |
| `sentence-build` | 点词成句 | `speak`、`words[]`、`image{src,alt}` |
| `digraph-pick` | 听音选字母组合 | `word`、`image{src,alt}`、`options[4]`、`answer` |

> 新增题型时，先扩展 `src/types/content.ts` 与 `tests/content.test.ts` 校验，再写数据。

## 语音与朗读规范（新增文案必读）

### 1. 铁律：英文引导语后必须紧跟中文解释（屏幕显示）

5 岁零基础孩子听不懂英文指令，所以**只出现英文而不给中文解释视为 bug**。

- 引导语统一维护在 `src/content/prompts.json`：`en` 与 `zh` 用相同的 key（目前是题型名），
  增删必须成对，不允许只改一边
- **引导语不朗读**：只取 `zh` 显示在题目卡片上，不能另写一份；`en` 保留用于文案对照，
  不再生成音频，`voice-map.json` 里也不应出现引导语条目
- 朗读内容只有题目内容：字母题读字母、图片题读单词；进关与切题规则相同，都是一进题就读
- 配对题进关不朗读，也不显示喇叭按钮；点击左侧大写字母时朗读该字母
- 答错自动重听只读题目内容；点喇叭「再听一遍」只重播要学的单词/字母
- **图片题只读单词本身，不读拼读首字母**：自动切题与手动点音标必须读同一段文本，否则会因
  音频来源不同而出现两种音色
- 题目内容（字母、单词）是孩子要学的东西，**不翻译**

新增/修改引导语的完整流程：

1. 改 `src/content/prompts.json`（`en`、`zh` 同时改）
2. 若涉及新题型，在 `src/types/content.ts` 加类型，在 `LevelView` 接题型组件
3. 无需生成音频；`npm test` 全绿（`tests/voice-map.test.ts` 会校验字母题都有音频、且没有引导语条目）

### 2. 音频生成与文件约定

| 项 | 约定 |
|---|---|
| 英文音色 | `en-US-JennyNeural`，语速 `-10%` |
| 中文女声 | `zh-CN-XiaoyiNeural`，语速 `-5%`（默认，目前无预生成文本） |
| 中文男声 | `zh-CN-YunxiNeural`，语速 `-5%`（目前无预生成文本） |
| 音频位置 | `public/voice/<sha1(key)[:12]>.mp3` |
| 映射文件 | `src/content/voice-map.json`，键 `en:<文本>`、`zh:<音色>:<文本>` |
| 生成脚本 | `scripts/make_voice.py`，命令 `npm run voice` |

- 依赖 `pip install edge-tts`；**只在生成时需要联网**，运行时完全离线
- 脚本幂等：已存在的音频跳过，只补新增文案
- 改了 `units.json` 中字母题的 `speak` 后**必须重跑**，否则测试失败；
  引导语（`prompts.json`）与图片题单词都不预生成，图片题单词统一走系统语音
  （Safari 优先选自然女声，见 `useTTS` 的 `PREFERRED_EN`）
- `voice-map.json` 由脚本写入，不要手改；音色标识 `xiaoyi` / `yunxi` 与 `useVoiceSetting.VOICE_ID` 保持一致

### 3. 运行时朗读链路

- **统一入口 `useSpeech()`**：`LevelView`、`SpeakerButton` 等只调用它，不要直接调 `useTTS`
- 每段依次尝试：当前音色音频 → 另一中文音色音频 → 系统 `speechSynthesis`
- `useTTS` 只做兜底；调用 `speakSequence(parts)` 时中文片段必须标 `lang: 'zh'`，缺省按英文
- 新一次朗读会暂停当前音频并丢弃旧序列；离开关卡时调用 `cancel()`
- **iOS Safari**：`App.vue` 在首个 `pointerdown` 调 `unlockAudio()`；全局**复用同一个 `<audio>` 元素**，
  不要每段 `new Audio()`，否则自动朗读会被拦截
- **慢速朗读**：自动朗读（进关、切题、答错重听）默认以 `SLOW_RATE = 0.6` 慢速播放；
  题目卡与拼读工具栏的黄色乌龟按钮排在常速喇叭前，点击以 `SLOW_RATE = 0.6` 重读整题内容；
  mp3 用 `playbackRate` 降速，系统语音把基础语速乘 0.6；每段结束必须把共享 `<audio>` 的
  `playbackRate` 复位为 1，否则下一次常速朗读会继承慢速
- PWA `vite.config.ts` 的 `globPatterns` 必须包含 `mp3`，否则离线时没有声音

### 4. 音色设置

- localStorage key `en-tutor-voice-v1`，值 `female` / `male`，默认 `female`，非法值回落默认
- 与进度 key `en-tutor-progress-v1` 完全独立，切换音色不得影响进度
- 设置页试听句使用 `prompts.zh['letter-pick']`；引导语音频已删除，试听会回退系统语音
- 新增音色要同步三处：`useVoiceSetting.VOICE_ID`、`scripts/make_voice.py` 的 `ZH_VOICES`、
  `SettingsView` 的 `VOICE_OPTIONS`

### 5. 语音相关测试

| 测试 | 覆盖内容 |
|---|---|
| `tests/voice-map.test.ts` | 每个字母题都有映射与音频文件；不保留引导语条目 |
| `tests/speech.test.ts` | 音频优先、音色回退、系统 TTS 兜底、打断旧序列 |
| `tests/voice-setting.test.ts` | 默认女声、持久化、非法值回落、与进度隔离 |
| `tests/settings.test.ts` | 设置页选项渲染、切换落盘、点击试听 |
| `tests/levelview.test.ts` | 只读题目内容、配对题不朗读、答错与喇叭只读内容 |
| `tests/tts.test.ts` | 中英文选音、链式朗读、`cancel()` |

## 成功动画与首页装饰约定

- 答题成功反馈：普通答对不播放奖励动画，直接可继续；只有连续答对第 3、6、9…题
  （`STREAK_MILESTONE = 3`）才从 `REWARD_POOL` 随机抽取载具大动画（`BIG_REWARD_MS = 1600ms`，
  避开上一次载具）；答错清零连对并重置。
- 动画结束前「继续」按钮禁用，`LevelView.handleContinue()` 也必须校验 `continueReady`，
  防止连点「检查」直接跳下一题；`prefers-reduced-motion: reduce` 时动画立即完成解锁。
- 奖励池、里程碑与首页装饰轮换统一维护在 `src/utils/celebration.ts`，不要在各组件里另写一份。
- 结算页用卡通人物激励图标替代星星展示，图标从 `CHEER_POOL` 按关卡轮换并带弹出/漂浮动画。
- 首页每个单元道路两侧轮换 2–4 个载具装饰（`.path-decor`，数量随关卡数收缩），与关卡奖励共用 `REWARD_POOL`，不拦截点击、减少动态效果时静止。
- 关卡节点文本字母用卡通字母贴纸样式（`tone-0`～`tone-4`），图片节点不受影响。
- 新增素材放 `public/emoji/` 并在 `public/credits.html` 署名。

## 实施进度账本（跨天续做）

计划文件位于 `docs/superpowers/plans/`，每条步骤带 `- [ ]` 复选框：

- 完成一个任务后：勾选该任务的全部复选框 + 单独 commit
- 新会话接管时：读取计划文件，从第一个未勾选任务继续
- 不要跳过验证步骤（测试/构建/手动验收）

## 常用验收路径

主页 → 第一关（听音选字母）→ 通关结算 → 回主页看解锁 → ⚙️ 设置页勾选恢复/清空（二次确认）
→ 竖屏窗口出现"请把平板横过来玩哦" → `npm run build && npm run preview` 断网刷新仍可玩。
