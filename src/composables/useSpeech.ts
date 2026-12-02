import voiceMap from '../content/voice-map.json'
import { useTTS } from './useTTS'
import type { SpeechPart, TTS } from './useTTS'
import { VOICE_ID, useVoiceSetting } from './useVoiceSetting'
import type { VoiceGender } from './useVoiceSetting'

/** 朗读门面：优先播放预生成的神经语音，缺失时回退系统 TTS */
export interface Speech {
  /** 按顺序朗读多段文本，返回 false 表示没有可读内容 */
  speakSequence(parts: SpeechPart[]): boolean
  /** 朗读单段文本（缺省英文） */
  speak(text: string): boolean
  /** 立刻停止音频与系统语音，用于离开关卡或切换题目 */
  cancel(): void
  isAvailable(): boolean
}

/** 播放器最小接口，便于单测注入假实现 */
export interface AudioLike {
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

/**
 * 解锁 iOS Safari 的媒体播放权限。
 * 需要在首个 pointerdown 等用户手势中调用一次；重复调用无副作用，失败也不阻断后续播放。
 */
export function unlockAudio(): void {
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
  }

  /** 播放单个文件；正常结束返回 true，加载失败/被拦截返回 false */
  function playFile(src: string): Promise<boolean> {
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
        const result = audio.play()
        if (result && typeof result.catch === 'function') result.catch(() => finish(false))
      } catch {
        finish(false)
      }
    })
  }

  async function run(id: number, parts: SpeechPart[]): Promise<void> {
    for (let i = 0; i < parts.length; i++) {
      if (id !== sequenceId) return
      let played = false
      for (const key of keysFor(parts[i])) {
        const src = resolveSrc(key)
        if (!src) continue
        const ok = await playFile(src)
        if (id !== sequenceId) return
        if (ok) {
          played = true
          break
        }
      }
      if (played) continue
      // 当前段音频缺失或被拦截：把本段及剩余内容交给系统语音，保证题目不会静音
      tts.speakSequence(parts.slice(i))
      return
    }
  }

  function speakSequence(parts: SpeechPart[]): boolean {
    const readable = parts.filter((p) => p.text.trim().length > 0)
    if (!readable.length) return false
    stop()
    const id = ++sequenceId
    void run(id, readable)
    return true
  }

  return {
    speak: (text: string) => speakSequence([{ text }]),
    speakSequence,
    cancel: () => {
      sequenceId++
      stop()
    },
    isAvailable: () => typeof Audio !== 'undefined' || tts.isAvailable(),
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
