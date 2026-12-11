# 朗读慢速播放设计

日期：2026-12-11
状态：已实现（手动验收待 iPad 实测）

## 背景与目标

当前关卡页的题目朗读只有常速一种：进关/切题自动朗读、点大喇叭「再听一遍」都按同一语速播放。
5 岁零基础的孩子第一次听单词或拼读时，常速容易连读成一团，需要能自己按一下、听一遍更慢的。

本次目标：

1. 在关卡页题目卡的大喇叭旁新增一颗「慢速」按钮
2. 点击后以慢速重新朗读当前题的完整内容（字母题读字母、图片题读单词、拼读题读 3 个音块 + 完整单词、句子题读整句）
3. 走现有的朗读链路：预生成 mp3 优先，缺失时仍能慢速回退系统语音
4. 常速行为、自动朗读、答错重听、进度与解锁逻辑全部不变

明确不做：

- 不在图片题音标、拼读音块、合起来读、句子词块、音标乐园卡片上加慢速按钮（界面会明显拥挤）
- 不新增「慢速模式」全局开关，不加设置项
- 不重新生成慢速音频文件

## 方案选择

| 方案 | 做法 | 结论 |
|---|---|---|
| **A. 播放速率** | mp3 设 `playbackRate`，系统语音降低 `utter.rate` | **采用**：不新增音频、即时生效，动态单词（走系统语音）也能慢放 |
| B. 预生成慢速音频 | Edge TTS 用更慢语速另生成一套 mp3 | 放弃：音频体积翻倍，且图片题单词没有 mp3，覆盖不全 |
| C. Web Audio 变速 | `AudioBufferSourceNode.playbackRate` | 放弃：效果与 A 相同，但要替换共享 `<audio>` 与 iOS 解锁链路，风险大 |

浏览器对 `HTMLMediaElement.playbackRate` 默认保持音高（`preservesPitch` 默认 `true`），
所以 0.7 倍速听起来只是慢，不会变成低音怪物。

## 交互与界面

- 题目卡左侧并排两颗圆形按钮：绿色大喇叭（常速）、黄色乌龟（慢速），尺寸都使用 `--speaker`（80px），满足儿童点按区 ≥ 80px。
- 慢速按钮配色：底色 `--yellow`、图标深棕色 `#6b5200`、底部投影 `--yellow-dark`，与绿色常速按钮区分明显，白字对比度不足因此不用白色。
- 两颗按钮各自持有独立的 `owner` 标识：只有被点的那颗播放「正在朗读」动画；点慢速会先打断常速再慢速重放。
- 配对题没有可读内容，两颗按钮都不渲染（维持现状判断 `speakerParts.length`）。
- 慢速系数 `SLOW_RATE = 0.7`：mp3 按 0.7 倍速；系统语音英文约 0.50、中文约 0.60（基础语速 × 0.7）。
- 窄屏兜底：`.prompt-card` 允许 `flex-wrap: wrap`，两颗按钮放不下时提示文字换到下一行，不挤压缩放按钮。

## 代码改动

### `src/composables/useTTS.ts`

- 新增并导出 `SpeakOptions { rate?: number }`，`rate` 为**基础语速的倍数**，缺省 1。
- `speakSequence(parts, onEnd?, options?)`：`utter.rate = 基础语速 × rate`。
- `speak(text, options?)` 同步透传，便于单段慢速朗读。

### `src/composables/useSpeech.ts`

- 导出 `SLOW_RATE = 0.7`，按钮与测试共用同一个常量。
- `Speech.speakSequence(parts, source?, options?)`、`speak(text, source?, options?)`，新增 `SpeakOptions` 类型透传（从 `useTTS` 复用）。
- `AudioLike` 增加可选 `playbackRate?: number`；`playFile(src, rate)` 在 `play()` 前赋值。
- 共享 `<audio>` 是全局复用的，**每段结束后必须复位为 1**（`finish()`、`stop()`、`cancel()` 三处），否则下一次常速朗读会继承慢速。
- 音频全部失败回退系统语音时，把 `options` 一并传给 `tts.speakSequence`，保证慢速意图不丢失。
- 自动朗读、答错重听不传 `options`，保持常速。

### `src/components/SlowIcon.vue`（新增）

- 单色乌龟 SVG，`viewBox="0 0 24 24"`、`preserveAspectRatio="xMidYMid meet"`，颜色继承 `currentColor`。
- 与 `SpeakerIcon` 一样显式写 `width`/`height` 兜底，避免 Safari 在 flex 容器里把 SVG 拉成椭圆。

### `src/components/SpeakerButton.vue`

- 新增可选属性 `slow?: boolean`（默认 `false`）。
- 渲染：`slow` 为真时显示 `SlowIcon`、加 `slow` 类、`aria-label="慢速再听一遍"`；否则维持喇叭图标与 `aria-label="再听一遍"`。
- 点击：`speech.speakSequence(parts, owner, slow ? { rate: SLOW_RATE } : undefined)`。
- 播放动画复用现有 `.playing` 样式，慢速按钮换成黄色描边环。

### `src/views/LevelView.vue`

```vue
<SpeakerButton v-if="speakerParts.length" :parts="speakerParts" />
<SpeakerButton v-if="speakerParts.length" slow :parts="speakerParts" />
```

`.prompt-card` 增加 `flex-wrap: wrap`。

## 边界与错误处理

- 慢速播放中再点常速按钮：走 `speakSequence` 内部的 `stop()`，正常打断并切换。
- 慢速播放中切题：`speakCurrent()` 重新朗读常速内容，旧序列因 `sequenceId` 失效不会串音。
- 系统语音不支持时：`tts.speakSequence` 返回 `false`，门面立刻收起播放动画（现有逻辑）。
- 音高保持依赖浏览器默认行为，不额外设置 `preservesPitch`，避免旧内核报错。

## 测试

| 文件 | 用例 |
|---|---|
| `tests/speech.test.ts` | 慢速时 `playbackRate = 0.7`；播完/取消后复位为 1；回退系统语音时把 `{ rate: 0.7 }` 传给 `tts.speakSequence` |
| `tests/tts.test.ts` | `rate` 选项映射到 `utter.rate`（英文/中文分别验证） |
| `tests/levelview.test.ts` | 题目卡渲染常速 + 慢速两颗按钮；配对题两颗都不渲染；点慢速以 `{ rate: 0.7 }` 朗读题目内容；点常速仍是原调用形状 |
| `tests/components.smoke.test.ts` | `SpeakerButton slow` 挂载冒烟，含 `aria-label` 与配色类 |

现有断言中 `speakSpy` 的调用形状若因新增第三参数变化，需要同步更新（常速保持两参数，慢速三参数）。

## 验收

- `npm test` 全绿、`npm run build` 通过
- 手动：进 U2 图片题，点黄色乌龟按钮，单词明显更慢且音高正常；再点绿色喇叭恢复常速
- 手动：进 U3 拼读题，点慢速后依次慢读 3 个音块与完整单词
- 手动：配对题看不到慢速按钮；切题、答错重听仍为常速
- 断网（`npm run preview`）下慢速按钮仍可用（mp3 已预缓存）
