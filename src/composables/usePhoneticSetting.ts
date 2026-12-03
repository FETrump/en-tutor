import { ref, type Ref } from 'vue'

/** 音标显示设置 key，与进度、音色存储完全独立 */
export const PHONETIC_STORAGE_KEY = 'en-tutor-phonetic-v1'

export interface PhoneticStore {
  readonly showPhonetic: Ref<boolean>
  setShowPhonetic(next: boolean): void
}

/**
 * 创建音标显示设置存储（听音选图图片下方的音标默认隐藏）。
 * @param storage 持久化介质，测试可注入内存 Storage
 */
export function createPhoneticSetting(storage: Storage): PhoneticStore {
  const showPhonetic = ref(load())

  function load(): boolean {
    try {
      return storage.getItem(PHONETIC_STORAGE_KEY) === '1'
    } catch {
      // 隐私模式等场景读写会抛错，默认隐藏
      return false
    }
  }

  function setShowPhonetic(next: boolean): void {
    showPhonetic.value = next
    try {
      storage.setItem(PHONETIC_STORAGE_KEY, next ? '1' : '0')
    } catch {
      // 无法持久化时至少本次会话内生效，不阻断交互
    }
  }

  return { showPhonetic, setShowPhonetic }
}

let singleton: PhoneticStore | null = null

/** 应用内全局音标设置单例，绑定浏览器 localStorage */
export function usePhoneticSetting(): PhoneticStore {
  if (!singleton) singleton = createPhoneticSetting(window.localStorage)
  return singleton
}

/** 测试用：丢弃单例，保证不同用例之间互不污染 */
export function resetPhoneticSettingSingleton(): void {
  singleton = null
}
