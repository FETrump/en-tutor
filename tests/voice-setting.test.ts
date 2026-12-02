import { describe, it, expect, beforeEach } from 'vitest'
import {
  createVoiceSetting,
  DEFAULT_VOICE,
  VOICE_STORAGE_KEY,
  resetVoiceSettingSingleton,
  useVoiceSetting,
} from '../src/composables/useVoiceSetting'
import { STORAGE_KEY } from '../src/composables/useProgress'

/** 内存版 Storage，替代 localStorage 以便测试 */
function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, v),
  }
}

describe('useVoiceSetting 朗读音色', () => {
  let storage: Storage
  beforeEach(() => {
    storage = memoryStorage()
    window.localStorage.clear()
    resetVoiceSettingSingleton()
  })

  it('默认女声', () => {
    const store = createVoiceSetting(storage)
    expect(store.voice.value).toBe(DEFAULT_VOICE)
    expect(store.voice.value).toBe('female')
  })

  it('切换后写入 localStorage 并即时生效', () => {
    const store = createVoiceSetting(storage)
    store.setVoice('male')
    expect(store.voice.value).toBe('male')
    expect(storage.getItem(VOICE_STORAGE_KEY)).toBe('male')
  })

  it('重新创建时读取已保存的音色', () => {
    storage.setItem(VOICE_STORAGE_KEY, 'male')
    expect(createVoiceSetting(storage).voice.value).toBe('male')
  })

  it('非法值回落默认女声，避免整段朗读失效', () => {
    storage.setItem(VOICE_STORAGE_KEY, 'robot')
    expect(createVoiceSetting(storage).voice.value).toBe('female')
  })

  it('忽略非法入参，不覆盖已有设置', () => {
    const store = createVoiceSetting(storage)
    store.setVoice('male')
    store.setVoice('robot' as never)
    expect(store.voice.value).toBe('male')
  })

  it('存储抛错时仍使用默认值，不影响应用启动', () => {
    const broken = {
      ...memoryStorage(),
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('denied') },
    } as Storage
    const store = createVoiceSetting(broken)
    expect(store.voice.value).toBe('female')
    expect(() => store.setVoice('male')).not.toThrow()
    expect(store.voice.value).toBe('male')
  })

  it('与进度存储完全独立，切换音色不改动进度 key', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ u1l1: 3 }))
    createVoiceSetting(storage).setVoice('male')
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ u1l1: 3 }))
  })

  it('单例绑定浏览器 localStorage', () => {
    useVoiceSetting().setVoice('male')
    expect(window.localStorage.getItem(VOICE_STORAGE_KEY)).toBe('male')
  })
})
