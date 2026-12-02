import { ref, type Ref } from 'vue'
import content from '../content/units.json'
import type { Unit } from '../types/content'

/** 进度持久化 key，改动它等同于重置所有用户进度 */
export const STORAGE_KEY = 'en-tutor-progress-v1'

export interface ProgressStore {
  readonly stars: Ref<Record<string, number>>
  getStars(levelId: string): number
  isUnlocked(levelId: string): boolean
  recordResult(levelId: string, stars: number): void
  setLevelCompleted(levelId: string, stars: number): void
  clearLevel(levelId: string): void
  resetAll(): void
}

/**
 * 创建进度存储。
 * 解锁规则：按 units.json 中关卡的线性顺序，上一关 >=1 星解锁下一关；
 * 因此未来追加新单元数据即可自动接入解锁链，无需改代码。
 * @param storage 持久化介质，测试注入内存 Storage
 * @param allUnits 全量单元（含 planned 单元，其 levels 为空不影响链路）
 */
export function createProgress(storage: Storage, allUnits: Unit[]): ProgressStore {
  const orderedIds = allUnits.flatMap((u) => u.levels.map((l) => l.id))
  const stars: Ref<Record<string, number>> = ref(load())

  function load(): Record<string, number> {
    try {
      const raw = storage.getItem(STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : {}
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      // 存储损坏（缓存被清/写入截断）时降级为空进度，避免白屏
      return {}
    }
  }

  function save(): void {
    storage.setItem(STORAGE_KEY, JSON.stringify(stars.value))
  }

  /** 星级夹取到 0–3，非法 id 直接忽略 */
  function write(levelId: string, value: number): void {
    if (!orderedIds.includes(levelId)) return
    stars.value[levelId] = Math.min(3, Math.max(0, Math.round(value)))
    save()
  }

  function getStars(levelId: string): number {
    return stars.value[levelId] ?? 0
  }

  function isUnlocked(levelId: string): boolean {
    const idx = orderedIds.indexOf(levelId)
    if (idx < 0) return false
    if (idx === 0) return true
    return getStars(orderedIds[idx - 1]) >= 1
  }

  return {
    stars,
    getStars,
    isUnlocked,
    recordResult: (levelId, value) => write(levelId, Math.max(getStars(levelId), value)),
    setLevelCompleted: (levelId, value) => write(levelId, value),
    clearLevel: (levelId) => write(levelId, 0),
    resetAll: () => {
      stars.value = {}
      save()
    },
  }
}

let singleton: ProgressStore | null = null

/** 应用内全局进度单例，绑定浏览器 localStorage 与真实关卡数据 */
export function useProgress(): ProgressStore {
  if (!singleton) singleton = createProgress(window.localStorage, content.units as Unit[])
  return singleton
}
