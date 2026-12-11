# 朗读慢速播放实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在关卡页题目卡新增「慢速」按钮，点击后以 0.7 倍速朗读当前题的完整内容，mp3 与系统语音两条链路都生效。

**Architecture:** 给 `useTTS` 增加 `SpeakOptions.rate`（基础语速倍数），给 `useSpeech` 增加 `options` 透传并在 mp3 上用 `playbackRate` 降速、结束后复位；`SpeakerButton` 增加 `slow` 变体（乌龟图标 + 黄色配色），`LevelView` 并列渲染常速与慢速两颗按钮。

**Tech Stack:** Vue 3 `<script setup>` + TypeScript、Vitest 4 + jsdom、HTMLMediaElement.playbackRate、Web Speech API。

## Global Constraints

- 语音链路顺序不可变：预生成 mp3 优先 → 另一中文音色 → 系统 `speechSynthesis` 兜底；慢速必须同时覆盖 mp3 与 TTS。
- 慢速系数固定为 `SLOW_RATE = 0.7`（定义在 `src/composables/useSpeech.ts`）。
- 共享 `<audio>` 元素每段结束、取消、打断时都必须把 `playbackRate` 复位为 1。
- 慢速按钮仅出现在关卡页题目卡；图片题音标、拼读音块、合起来读、句子词块、音标乐园都不加。
- 点按区 ≥ 80px；慢速按钮配色使用 `--yellow` / `--yellow-dark`，图标 `#6b5200`。
- 所有 UI 文案、代码注释用中文；commit 格式 `type(scope): 中文摘要`，一个 commit 一个主题。
- 每个任务结束都要 `npx vitest run <相关测试文件>` 全绿；最终 `npm test`、`npm run build` 全绿。

---

### Task 1: TTS 支持语速倍数

**Files:**
- Modify: `src/composables/useTTS.ts`
- Test: `tests/tts.test.ts`

**Interfaces:**
- Consumes: 现有 `SpeechPart`、`RATE_EN = 0.72`、`RATE_ZH = 0.85`
- Produces:
  - `export interface SpeakOptions { rate?: number }`（`rate` 为基础语速倍数，缺省 1）
  - `TTS.speakSequence(parts: SpeechPart[], onEnd?: () => void, options?: SpeakOptions): boolean`
  - `TTS.speak(text: string, options?: SpeakOptions): boolean`

- [ ] **Step 1: 写失败的测试**

在 `tests/tts.test.ts` 的 `describe('useTTS', ...)` 内、`it('中文片段语速比英文更接近常速，且不套单字母句点', ...)` 之后插入：

```ts
  it('rate 选项按倍数降低英文与中文语速', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis).speakSequence(
      [{ text: 'A' }, { text: 'A', lang: 'zh' }],
      undefined,
      { rate: 0.7 },
    )
    finish(synth, 0)
    const [en, zh] = utterances(synth)
    expect(en.rate).toBeCloseTo(0.72 * 0.7)
    expect(zh.rate).toBeCloseTo(0.85 * 0.7)
  })
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/tts.test.ts`
Expected: FAIL，报错类似 `Expected: 0.504, Received: 0.72`（`rate` 选项尚未生效）。

- [ ] **Step 3: 实现最小改动**

`src/composables/useTTS.ts` 在 `SpeechLang` 类型之后新增：

```ts
/** 朗读选项：rate 为基础语速的倍数（1 为常速，0.7 为慢速） */
export interface SpeakOptions {
  rate?: number
}
```

`TTS` 接口改为：

```ts
export interface TTS {
  /** 朗读单个英文文本；先取消上一条防止叠音。返回 false 表示环境不支持 */
  speak(text: string, options?: SpeakOptions): boolean
  /**
   * 按顺序朗读多段文本（如英文指令 + 中文解释 + 题目内容）。
   * 每段等上一段结束再发，避免部分引擎在队列中切换音色时沿用上一段的声音。
   * @param onEnd 全部读完后回调，供播放按钮收起「正在播放」动画
   * @param options 变速选项，rate 为基础语速倍数
   */
  speakSequence(parts: SpeechPart[], onEnd?: () => void, options?: SpeakOptions): boolean
  /** 立刻停止当前朗读并丢弃排队中的片段，用于音频与系统语音互相接管 */
  cancel(): void
  isAvailable(): boolean
}
```

`speakSequence` 内部改成：

```ts
  function speakSequence(
    parts: SpeechPart[],
    onEnd?: () => void,
    options?: SpeakOptions,
  ): boolean {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    const readable = parts.filter((p) => p.text.trim().length > 0)
    if (!readable.length) return false
    // 只有正在朗读时才取消，避免 Chrome 的 cancel+speak 竞态吞掉新语音
    if (synth.speaking || synth.pending) synth.cancel()
    const id = ++sequenceId
    const rate = options?.rate ?? 1

    function speakAt(index: number): void {
      // 序列已被新朗读取代，丢弃剩余片段
      if (id !== sequenceId) return
      if (index >= readable.length) {
        onEnd?.()
        return
      }
      const part = readable[index]
      const lang = part.lang ?? 'en'
      // 单字母补句点只用于英文，中文片段保持原样
      const text = lang === 'en' && SINGLE_LETTER.test(part.text) ? `${part.text}.` : part.text
      const utter = new SpeechSynthesisUtterance(text)
      const voice = lang === 'zh' ? pickZhVoice() : pickEnVoice()
      utter.lang = voice ? voice.lang : lang === 'zh' ? 'zh-CN' : 'en-US'
      utter.rate = (lang === 'zh' ? RATE_ZH : RATE_EN) * rate
      utter.pitch = lang === 'zh' ? PITCH_ZH : PITCH_EN
      if (voice) utter.voice = voice
      // 链式朗读：切换语音时若一次性排队，部分引擎会沿用上一段音色把中文读成英文腔
      utter.onend = () => speakAt(index + 1)
      utter.onerror = () => speakAt(index + 1)
      synth!.speak(utter)
    }

    speakAt(0)
    return true
  }
```

返回值里的 `speak` 改为：

```ts
    speak: (text: string, options?: SpeakOptions) =>
      speakSequence([{ text }], undefined, options),
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/tts.test.ts`
Expected: PASS，全部用例通过（原有语速用例仍满足 `rate < 0.8`）。

- [ ] **Step 5: 提交**

```bash
git add src/composables/useTTS.ts tests/tts.test.ts
git commit -m "feat(tts): 支持按倍数调整朗读语速"
```

---

### Task 2: useSpeech 支持慢速与播放速率复位

**Files:**
- Modify: `src/composables/useSpeech.ts`
- Test: `tests/speech.test.ts`

**Interfaces:**
- Consumes: Task 1 的 `SpeakOptions`、`TTS.speakSequence(parts, onEnd?, options?)`
- Produces:
  - `export const SLOW_RATE = 0.7`
  - `Speech.speakSequence(parts, source?, options?: SpeakOptions): boolean`
  - `Speech.speak(text, source?, options?: SpeakOptions): boolean`
  - `AudioLike` 新增可选 `playbackRate?: number`

- [ ] **Step 1: 写失败的测试**

先给 `tests/speech.test.ts` 的假播放器补上速率字段，完整替换为：

```ts
class FakeAudio implements AudioLike {
  src: string
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  paused = false
  playCount = 0
  playbackRate = 1

  constructor(src: string) {
    this.src = src
  }

  play(): Promise<void> {
    this.playCount++
    return Promise.resolve()
  }

  pause(): void {
    this.paused = true
  }

  finish(): void {
    this.onended?.()
  }

  fail(): void {
    this.onerror?.()
  }
}
```

然后更新 3 处已有的 TTS 断言，把第三个参数补上（`run()` 之后会固定传 `options`，常速时为 `undefined`）：

```ts
expect(tts.speakSequence).toHaveBeenCalledWith(
  [{ text: '你好', lang: 'zh' }],
  expect.any(Function),
  undefined,
)
```

（文件里第 163、174、304 行三处都是同一句，全部替换。）

再在 `describe('useSpeech 预生成音频优先', ...)` 内、`it('播放被浏览器拦截时回退系统 TTS', ...)` 之前插入 4 个新用例：

```ts
  it('慢速朗读：音频按 rate 降低播放速度', () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    expect(audios[0].playbackRate).toBe(0.7)
  })

  it('慢速朗读结束后复位播放速率，避免下一次常速被拖慢', async () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    audios[0].finish()
    await tick()
    expect(audios[0].playbackRate).toBe(1)
  })

  it('取消慢速朗读时也复位播放速率', () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    speech.cancel()
    expect(audios[0].playbackRate).toBe(1)
  })

  it('音频缺失回退系统语音时保留慢速选项', () => {
    const { speech, tts } = setup({ map: {} })
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    expect(tts.speakSequence).toHaveBeenCalledWith(
      [{ text: 'Hi' }],
      expect.any(Function),
      { rate: 0.7 },
    )
  })
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/speech.test.ts`
Expected: FAIL —— `playbackRate` 仍为 1，且类型上 `speakSequence` 还不接受第三个参数。

- [ ] **Step 3: 实现**

`src/composables/useSpeech.ts` 顶部类型改动：

```ts
import type { SpeakOptions, SpeechPart, TTS } from './useTTS'

/**
 * 慢速朗读系数：mp3 按 0.7 倍速播放；系统语音再把基础语速乘 0.7。
 * 与慢速按钮共用同一常量，避免界面与测试各写一个数字。
 */
export const SLOW_RATE = 0.7
```

`Speech` 接口改为：

```ts
export interface Speech {
  /** 按顺序朗读多段文本，返回 false 表示没有可读内容；options.rate 为语速倍数 */
  speakSequence(parts: SpeechPart[], source?: SpeechSource, options?: SpeakOptions): boolean
  /** 朗读单段文本（缺省英文） */
  speak(text: string, source?: SpeechSource, options?: SpeakOptions): boolean
  /** 立刻停止音频与系统语音，用于离开关卡或切换题目 */
  cancel(): void
  isAvailable(): boolean
  /** 是否正在朗读：播放按钮据此展示图标动画 */
  speaking: Ref<boolean>
  /** 当前朗读的发起者；null 表示自动朗读 */
  source: Ref<SpeechSource | null>
}
```

`AudioLike` 增加：

```ts
export interface AudioLike {
  /** 播放速率：共享 audio 元素复用时靠它实现慢速 */
  playbackRate?: number
  onended: (() => void) | null
  onerror: (() => void) | null
  play(): Promise<void> | void
  pause(): void
}
```

在 `resolveSrc` 之前新增复位辅助函数：

```ts
  /** 共享 audio 元素会被后续朗读复用：每段结束都必须把速率复位，否则常速会继承慢速 */
  function restoreRate(audio: AudioLike): void {
    try {
      audio.playbackRate = 1
    } catch {
      // 只读实现或旧内核不支持变速，忽略即可
    }
  }
```

`stop()` 的暂停分支改为：

```ts
    if (current) {
      const audio = current
      current = null
      restoreRate(audio)
      try {
        // 只暂停、不卸载 src：iOS 对已解锁元素的信任会随移除 src 丢失
        audio.pause()
      } catch {
        // 个别浏览器在暂停时会抛错，忽略即可
      }
    }
```

`playFile` 改为接收速率并在结束/中断时复位：

```ts
  /** 播放单个文件；正常结束返回 true，加载失败/被拦截返回 false */
  function playFile(src: string, rate: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let audio: AudioLike
      try {
        audio = createAudio(src)
      } catch {
        resolve(false)
        return
      }
      current = audio
      const token = ++playToken
      let settled = false
      const finish = (ok: boolean): void => {
        if (settled) return
        settled = true
        audio.onended = null
        audio.onerror = null
        restoreRate(audio)
        // 只有最新一段才能清理共享状态，避免旧回调打断新一段
        if (token === playToken) {
          abortCurrent = null
          if (current === audio) current = null
        }
        resolve(ok)
      }
      abortCurrent = () => finish(false)
      audio.onended = () => finish(true)
      audio.onerror = () => finish(false)
      try {
        audio.playbackRate = rate
        const result = audio.play()
        if (result && typeof result.catch === 'function') result.catch(() => finish(false))
      } catch {
        finish(false)
      }
    })
  }
```

`run` 改为：

```ts
  async function run(id: number, parts: SpeechPart[], options?: SpeakOptions): Promise<void> {
    const rate = options?.rate ?? 1
    for (let i = 0; i < parts.length; i++) {
      if (id !== sequenceId) return
      let played = false
      for (const key of keysFor(parts[i])) {
        const src = resolveSrc(key)
        if (!src) continue
        const ok = await playFile(src, rate)
        if (id !== sequenceId) return
        if (ok) {
          played = true
          break
        }
      }
      if (played) continue
      // 当前段音频缺失或被拦截：把本段及剩余内容交给系统语音，保证题目不会静音
      // 系统语音没有可靠的结束事件，读完后由回调收起动画；慢速选项必须一并透传
      if (!tts.speakSequence(parts.slice(i), () => finishSpeaking(id), options)) {
        finishSpeaking(id)
      }
      return
    }
    finishSpeaking(id)
  }
```

`speakSequence` 签名与调用改为：

```ts
  function speakSequence(
    parts: SpeechPart[],
    from?: SpeechSource,
    options?: SpeakOptions,
  ): boolean {
    const readable = parts.filter((p) => p.text.trim().length > 0)
    if (!readable.length) return false
    stop()
    const id = ++sequenceId
    source.value = from ?? null
    speaking.value = true
    void run(id, readable, options)
    return true
  }
```

返回值改为：

```ts
  return {
    speak: (text: string, from?: SpeechSource, options?: SpeakOptions) =>
      speakSequence([{ text }], from, options),
    speakSequence,
    cancel: () => {
      sequenceId++
      stop()
    },
    isAvailable: () => typeof Audio !== 'undefined' || tts.isAvailable(),
    speaking,
    source,
  }
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/speech.test.ts tests/tts.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/composables/useSpeech.ts tests/speech.test.ts
git commit -m "feat(speech): 支持慢速朗读并复位播放速率"
```

---

### Task 3: 乌龟图标与 SpeakerButton 慢速变体

**Files:**
- Create: `src/components/SlowIcon.vue`
- Modify: `src/components/SpeakerButton.vue`
- Test: `tests/components.smoke.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `SLOW_RATE`、`Speech.speakSequence(parts, source?, options?)`
- Produces: `SpeakerButton` 新增 `slow?: boolean` 属性（默认 `false`）

- [ ] **Step 1: 写失败的测试**

`tests/components.smoke.test.ts` 的 `vi.mock` 返回值补上 `SLOW_RATE`，否则组件拿到 `undefined`：

```ts
vi.mock('../src/composables/useSpeech', async () => {
  const { ref } = await import('vue')
  const speech = {
    speak: vi.fn(() => true),
    speakSequence: vi.fn(() => true),
    cancel: vi.fn(),
    isAvailable: () => true,
    speaking: ref(false),
    source: ref<object | null>(null),
  }
  return { useSpeech: () => speech, SLOW_RATE: 0.7 }
})
```

在 `it('SpeakerButton 渲染可点击喇叭按钮', ...)` 之后插入：

```ts
  it('SpeakerButton 慢速变体：乌龟图标、慢速标注与 0.7 倍速调用', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }], slow: true } })
    const btn = w.find('.speaker-btn')
    expect(btn.classes()).toContain('slow')
    expect(btn.attributes('aria-label')).toBe('慢速再听一遍')
    expect(btn.find('svg').classes()).toContain('slow-icon')
    await btn.trigger('click')
    expect(useSpeech().speakSequence).toHaveBeenLastCalledWith(
      [{ text: 'Hello' }],
      expect.any(Object),
      { rate: 0.7 },
    )
  })

  it('SpeakerButton 常速变体保持两参数调用', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Bye' }] } })
    await w.find('.speaker-btn').trigger('click')
    expect(useSpeech().speakSequence).toHaveBeenLastCalledWith(
      [{ text: 'Bye' }],
      expect.any(Object),
    )
  })
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/components.smoke.test.ts`
Expected: FAIL —— `slow` 属性未声明、没有 `slow-icon`、`aria-label` 仍是「再听一遍」。

- [ ] **Step 3: 实现**

新建 `src/components/SlowIcon.vue`：

```vue
<script setup lang="ts">
/**
 * 慢速朗读图标：一只乌龟，与喇叭图标形成「常速 / 慢速」对照。
 *
 * 与 SpeakerIcon 一样显式写宽高兜底，避免 Safari 在 flex 容器里把内联 SVG
 * 算成 300×150 的横向椭圆；颜色继承 currentColor，尺寸由使用方控制。
 */
</script>

<template>
  <svg
    class="slow-icon"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <!-- 龟壳 -->
    <path
      d="M10.5 5.5c4.4 0 7.5 3 7.5 7.2 0 1.1-.4 2.1-1.1 2.8H4.1c-.7-.7-1.1-1.7-1.1-2.8 0-4.2 3.1-7.2 7.5-7.2z"
      fill="currentColor"
    />
    <!-- 头与眼睛 -->
    <circle cx="19.2" cy="12.2" r="2.6" fill="currentColor" />
    <circle cx="19.9" cy="11.5" r="0.7" fill="#fff" />
    <!-- 四足 -->
    <rect x="4.6" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <rect x="9.2" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <rect x="13.8" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <!-- 尾巴 -->
    <path d="M3.2 15.8 1 17.2l2.4.9z" fill="currentColor" />
    <!-- 龟壳纹路用白色，黄底与棕色壳上都清晰 -->
    <path class="shell-lines" d="M10.5 7.4v6.6M7.2 9.4l1.4 4.6M13.8 9.4l-1.4 4.6" />
  </svg>
</template>

<style scoped>
.slow-icon {
  display: block;
  flex: none;
}
.shell-lines {
  fill: none;
  stroke: #fff;
  stroke-width: 1.2;
  stroke-linecap: round;
}
</style>
```

修改 `src/components/SpeakerButton.vue`：

```ts
import { computed } from 'vue'
import { SLOW_RATE, useSpeech } from '../composables/useSpeech'
import type { SpeechPart } from '../composables/useTTS'
import SpeakerIcon from './SpeakerIcon.vue'
import SlowIcon from './SlowIcon.vue'

const props = withDefaults(defineProps<{ parts: SpeechPart[]; slow?: boolean }>(), {
  slow: false,
})
const speech = useSpeech()
/** 本按钮的标识：只有自己发起或进关自动朗读时动，卡片音标播放时不让大按钮跟着动 */
const owner = {}
const playing = computed(() => {
  if (!speech.speaking?.value) return false
  const from = speech.source?.value ?? null
  return from === null || from === owner
})

/** 点击朗读；慢速按钮降到 SLOW_RATE，常速按钮保持原调用形状 */
function play(): void {
  if (props.slow) speech.speakSequence(props.parts, owner, { rate: SLOW_RATE })
  else speech.speakSequence(props.parts, owner)
}

defineExpose({ play })
```

模板改为：

```vue
<template>
  <button
    class="speaker-btn"
    :class="{ playing, slow }"
    :aria-label="slow ? '慢速再听一遍' : '再听一遍'"
    @click="play"
  >
    <SlowIcon v-if="slow" />
    <SpeakerIcon v-else />
  </button>
</template>
```

样式在 `.speaker-btn:active { ... }` 之后追加：

```css
/* 慢速按钮用黄色区别于绿色常速按钮；白字在黄底上对比度不足，改用深棕 */
.speaker-btn.slow {
  background: var(--yellow);
  color: #6b5200;
  box-shadow: 0 6px 0 var(--yellow-dark);
}
.speaker-btn.slow:active {
  box-shadow: 0 1px 0 var(--yellow-dark);
}
.speaker-btn.slow.playing::after {
  border-color: var(--yellow-dark);
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/components.smoke.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/components/SlowIcon.vue src/components/SpeakerButton.vue tests/components.smoke.test.ts
git commit -m "feat(speaker): 新增乌龟图标的慢速朗读按钮"
```

---

### Task 4: 关卡页接入慢速按钮并补文档

**Files:**
- Modify: `src/views/LevelView.vue:162-166`（题目卡模板）、`src/views/LevelView.vue:218-231`（`.prompt-card` 样式）
- Modify: `AGENTS.md`（语音章节新增一条规范）
- Test: `tests/levelview.test.ts`

**Interfaces:**
- Consumes: Task 3 的 `SpeakerButton` 的 `slow` 属性
- Produces: 无对外接口，仅页面行为

- [ ] **Step 1: 写失败的测试**

`tests/levelview.test.ts` 的 `useSpeech` mock 补上 `SLOW_RATE`：

```ts
vi.mock('../src/composables/useSpeech', () => ({
  SLOW_RATE: 0.7,
  useSpeech: () => ({
    speak: speakSpy,
    speakSequence: speakSpy,
    cancel: vi.fn(),
    isAvailable: () => true,
  }),
  unlockAudio: vi.fn(),
}))
```

在 `it('点喇叭「再听一遍」重读题目内容', ...)` 之后插入：

```ts
  it('题目卡并列渲染常速与慢速两颗喇叭按钮', async () => {
    const w = await mountLevel('u1l1')
    const btns = w.findAll('.speaker-btn')
    expect(btns).toHaveLength(2)
    expect(btns[0].attributes('aria-label')).toBe('再听一遍')
    expect(btns[1].attributes('aria-label')).toBe('慢速再听一遍')
  })

  it('点慢速按钮以 0.7 倍速重读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.findAll('.speaker-btn')[1].trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith(
      [{ text: 'A' }],
      expect.any(Object),
      { rate: 0.7 },
    )
  })
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/levelview.test.ts`
Expected: FAIL —— 只渲染 1 颗按钮（`toHaveLength(2)` 失败）。

- [ ] **Step 3: 实现**

`src/views/LevelView.vue` 题目卡改为：

```vue
      <div class="prompt-card">
        <SpeakerButton v-if="speakerParts.length" :parts="speakerParts" />
        <SpeakerButton v-if="speakerParts.length" slow :parts="speakerParts" />
        <p class="q-hint">{{ hintText }}</p>
      </div>
```

`.prompt-card` 样式增加换行兜底（放在 `max-width: 100%;` 之后）：

```css
  /* 窄屏放不下「大喇叭 + 慢速 + 提示文字」时整体换行，不挤压 80px 按钮 */
  flex-wrap: wrap;
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/levelview.test.ts`
Expected: PASS（配对题仍只有 0 颗按钮的旧用例不变）。

- [ ] **Step 5: 提交代码**

```bash
git add src/views/LevelView.vue tests/levelview.test.ts
git commit -m "feat(level): 题目卡接入慢速朗读按钮"
```

- [ ] **Step 6: 更新项目规范文档**

`AGENTS.md` 的「### 3. 运行时朗读链路」中，在 `- **iOS Safari**：...` 条目之后新增：

```markdown
- **慢速朗读**：关卡页题目卡在大喇叭旁提供乌龟按钮，点击以 `SLOW_RATE = 0.7` 重读整题内容；
  mp3 用 `playbackRate` 降速，系统语音把基础语速乘 0.7；每段结束必须把共享 `<audio>` 的
  `playbackRate` 复位为 1，否则下一次常速朗读会继承慢速
```

- [ ] **Step 7: 提交文档**

```bash
git add AGENTS.md
git commit -m "docs(agents): 补充慢速朗读规范"
```

- [ ] **Step 8: 全量验证**

Run: `npm test`
Expected: 所有测试文件 PASS，无失败用例。

Run: `npm run build`
Expected: 构建成功，生成 `dist/`，无 TypeScript 报错。

---

## 手动验收清单

- [ ] 进 U2 图片题，点黄色乌龟：单词明显更慢且音高正常；再点绿色喇叭恢复常速
- [ ] 进 U3 拼读题，点慢速：依次慢读 3 个音块与完整单词
- [ ] 进 U1 字母题，点慢速：字母慢读且不被读成冠词
- [ ] 配对题（U1 第 6 关）：看不到任何喇叭按钮
- [ ] 答错自动重听、点常速喇叭：仍是常速
- [ ] `npm run build && npm run preview` 断网刷新，慢速按钮仍能出声
