import { ref, shallowRef } from 'vue'
import type { Ref } from 'vue'
import voiceMap from '../content/voice-map.json'
import { useTTS } from './useTTS'
import type { SpeakOptions, SpeechPart, TTS } from './useTTS'
import { VOICE_ID, useVoiceSetting } from './useVoiceSetting'
import type { VoiceGender } from './useVoiceSetting'

/**
 * 慢速朗读系数：mp3 按 0.7 倍速播放；系统语音再把基础语速乘 0.7。
 * 与慢速按钮共用同一常量，避免界面与测试各写一个数字。
 */
export const SLOW_RATE = 0.7

/**
 * 朗读发起者标识。由按钮传入自己的对象标识，界面据此只让被点击的按钮播动画；
 * 不传表示自动朗读（如进关自动念题）。
 */
export type SpeechSource = object

/** 朗读门面：优先播放预生成的神经语音，缺失时回退系统 TTS */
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

/** 播放器最小接口，便于单测注入假实现 */
export interface AudioLike {
  /** 播放速率：共享 audio 元素复用时靠它实现慢速 */
  playbackRate?: number
  /** 默认播放速率：换 src 触发加载时浏览器会用它重置 playbackRate */
  defaultPlaybackRate?: number
  onended: (() => void) | null
  onerror: (() => void) | null
  play(): Promise<void> | void
  pause(): void
}

export interface SpeechOptions {
  /** 文本到音频路径的映射，默认读取生成脚本产出的 voice-map.json */
  map?: Record<string, string>
  /** 部署基路径，默认取 Vite 的 BASE_URL */
  baseUrl?: string
  /** 系统语音兜底，默认使用全局 TTS 单例 */
  tts?: TTS
  /** 音频构造器，默认 new Audio(src) */
  createAudio?: (src: string) => AudioLike
  /** 当前音色，默认读取全局音色设置 */
  getVoice?: () => VoiceGender
}

/** 一段 0.05 秒的静音 WAV：iOS 必须在用户手势内播放过音频，后续自动朗读才不会被拦截 */
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAA=='

let unlocked = false
/** 全局复用一个 audio 元素：iOS Safari 的解锁只对该元素长期生效 */
let sharedAudio: HTMLAudioElement | null = null

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  if (!sharedAudio) {
    sharedAudio = new Audio()
    sharedAudio.preload = 'auto'
  }
  return sharedAudio
}

let speechUnlocked = false
/**
 * 预热系统语音：iOS 的 speechSynthesis 同样要求首次 speak() 发生在用户手势内，
 * 否则之后的自动朗读（如进关后自动念单词）会被静默丢弃、没有声音也没有事件。
 * 这里播一段静音占位，把手势“信任”留给整个会话；重复调用无副作用。
 */
export function unlockSpeech(): void {
  if (speechUnlocked) return
  if (typeof window === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return
  const synth = window.speechSynthesis
  if (!synth) return
  speechUnlocked = true
  try {
    const utter = new SpeechSynthesisUtterance(' ')
    utter.volume = 0
    utter.rate = 2
    synth.speak(utter)
    // 占位仅用于借手势解除限制：立刻清空队列，避免它停留在 speaking 状态，
    // 导致首次真正朗读单词时先 cancel 再 speak，新语音被引擎吞掉。
    synth.cancel()
  } catch {
    // 预热失败不阻断后续朗读，交给运行时回退
    speechUnlocked = false
  }
}

/**
 * 解锁 iOS Safari 的媒体播放权限。
 * 需要在首个 pointerdown 等用户手势中调用一次；重复调用无副作用，失败也不阻断后续播放。
 * 音频与系统语音共用这一次手势解锁，避免单词朗读被 iOS 静音拦截。
 */
export function unlockAudio(): void {
  unlockSpeech()
  if (unlocked) return
  const audio = getSharedAudio()
  if (!audio) return
  unlocked = true
  try {
    audio.volume = 0
    audio.src = SILENT_WAV
    const result = audio.play()
    if (result && typeof result.then === 'function') {
      void result.then(() => { audio.volume = 1 }).catch(() => { audio.volume = 1 })
    } else {
      audio.volume = 1
    }
  } catch {
    // 解锁失败时后续配音仍会尝试播放，不做用户可见提示
    audio.volume = 1
  }
}

/**
 * 创建朗读门面。
 * 音频键规则：英文 `en:<文本>`，中文 `zh:<音色>:<文本>`；
 * 中文片段在当前音色文件缺失或播放失败时自动换另一音色，仍失败才回退系统 TTS。
 */
export function createSpeech(options: SpeechOptions = {}): Speech {
  const map = options.map ?? (voiceMap as Record<string, string>)
  const baseUrl = options.baseUrl ?? import.meta.env.BASE_URL
  const tts = options.tts ?? useTTS()
  const createAudio = options.createAudio ?? ((src: string) => {
    // 复用同一元素，iOS 解锁后换 src 仍可自动播放
    const audio = getSharedAudio()
    if (!audio) throw new Error('audio unavailable')
    audio.src = src
    return audio
  })
  const getVoice = options.getVoice ?? (() => useVoiceSetting().voice.value)

  /** 序列自增标记：新一次朗读开始后，旧序列的异步回调整体失效 */
  let sequenceId = 0
  /** 单段播放标记：避免上一段迟到的 play() 回调清掉下一段的状态 */
  let playToken = 0
  let current: AudioLike | null = null
  let abortCurrent: (() => void) | null = null
  /** 全局播放状态：组件据此让喇叭图标在朗读期间动起来 */
  const speaking = ref(false)
  /**
   * 本次朗读的发起者：只有点击的那个按钮才播放动画，避免多个按钮一起动。
   * 用 shallowRef 保留对象身份，组件才能用 === 判断“是不是我发起的”。
   */
  const source = shallowRef<SpeechSource | null>(null)

  /** 只有当前序列才能结束播放状态，避免旧序列的迟到回调熄灭新一次的动画 */
  function finishSpeaking(id: number): void {
    if (id === sequenceId) speaking.value = false
  }

  /** 共享 audio 元素会被后续朗读复用：每段结束都必须把速率复位，否则常速会继承慢速 */
  function restoreRate(audio: AudioLike): void {
    try {
      audio.defaultPlaybackRate = 1
      audio.playbackRate = 1
    } catch {
      // 只读实现或旧内核不支持变速，忽略即可
    }
  }

  function resolveSrc(key: string): string | null {
    const path = map[key]
    if (!path) return null
    const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    return `${base}${path.replace(/^\/+/, '')}`
  }

  /** 中文先试当前音色，再试另一音色；英文只有本音色一份 */
  function keysFor(part: SpeechPart): string[] {
    if (part.lang !== 'zh') return [`en:${part.text}`]
    const voice = getVoice()
    const currentVoice = VOICE_ID[voice]
    const otherVoice = VOICE_ID[voice === 'female' ? 'male' : 'female']
    return [`zh:${currentVoice}:${part.text}`, `zh:${otherVoice}:${part.text}`]
  }

  function stop(): void {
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
    abortCurrent?.()
    abortCurrent = null
    tts.cancel()
    speaking.value = false
    source.value = null
  }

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
        // 换 src 触发加载时浏览器会把 playbackRate 重置为 defaultPlaybackRate，
        // 两个都写；iPad Safari 在播放真正启动时还会再重置一次，play() 完成后再补写
        audio.defaultPlaybackRate = rate
        audio.playbackRate = rate
        const result = audio.play()
        if (result && typeof result.then === 'function') {
          void result.then(
            () => {
              // 已被新一次朗读接管时不能回写旧速率，否则会污染新播放
              if (!settled && token === playToken) audio.playbackRate = rate
            },
            () => finish(false),
          )
        }
      } catch {
        finish(false)
      }
    })
  }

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
}

let singleton: Speech | null = null

/** 应用内全局朗读门面单例 */
export function useSpeech(): Speech {
  if (!singleton) singleton = createSpeech()
  return singleton
}

/** 测试用：丢弃单例，便于重新注入依赖 */
export function resetSpeechSingleton(): void {
  singleton = null
}
