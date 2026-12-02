import { ref, type Ref } from 'vue'

/** 音色持久化 key，与进度存储完全独立，清空进度不会影响音色设置 */
export const VOICE_STORAGE_KEY = 'en-tutor-voice-v1'

/** 可选中文音色：女声（晓伊）与男声（云希） */
export type VoiceGender = 'female' | 'male'

/** 音色在 voice-map.json 中的标识，与生成脚本保持一致 */
export const VOICE_ID: Record<VoiceGender, string> = {
  female: 'xiaoyi',
  male: 'yunxi',
}

/** 默认女声：孩子听女声更亲切，且家长首次进入无需额外设置 */
export const DEFAULT_VOICE: VoiceGender = 'female'

export interface VoiceStore {
  readonly voice: Ref<VoiceGender>
  setVoice(next: VoiceGender): void
}

function isVoiceGender(value: unknown): value is VoiceGender {
  return value === 'female' || value === 'male'
}

/**
 * 创建音色设置存储。
 * 读到被清空、手改或旧版本遗留的非法值时回落默认女声，避免朗读整段失效。
 * @param storage 持久化介质，测试可注入内存 Storage
 */
export function createVoiceSetting(storage: Storage): VoiceStore {
  const voice = ref<VoiceGender>(load())

  function load(): VoiceGender {
    try {
      const saved = storage.getItem(VOICE_STORAGE_KEY)
      return isVoiceGender(saved) ? saved : DEFAULT_VOICE
    } catch {
      // 隐私模式等场景读写会抛错，直接使用默认值
      return DEFAULT_VOICE
    }
  }

  function setVoice(next: VoiceGender): void {
    if (!isVoiceGender(next)) return
    voice.value = next
    try {
      storage.setItem(VOICE_STORAGE_KEY, next)
    } catch {
      // 无法持久化时至少本次会话内生效，不阻断交互
    }
  }

  return { voice, setVoice }
}

let singleton: VoiceStore | null = null

/** 应用内全局音色设置单例，绑定浏览器 localStorage */
export function useVoiceSetting(): VoiceStore {
  if (!singleton) singleton = createVoiceSetting(window.localStorage)
  return singleton
}

/** 测试用：丢弃单例，保证不同用例之间互不污染 */
export function resetVoiceSettingSingleton(): void {
  singleton = null
}
