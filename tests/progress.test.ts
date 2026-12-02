import { describe, it, expect, beforeEach } from 'vitest'
import { createProgress, STORAGE_KEY } from '../src/composables/useProgress'
import type { Unit } from '../src/types/content'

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

const units = [
  { id: 'u1', title: '一', subtitle: '', color: '#fff', status: 'active', levels: [
    { id: 'u1l1', title: '1', questions: [] },
    { id: 'u1l2', title: '2', questions: [] },
    { id: 'u1l3', title: '3', questions: [] },
  ]},
  { id: 'u2', title: '二', subtitle: '', color: '#fff', status: 'active', levels: [
    { id: 'u2l1', title: '1', questions: [] },
  ]},
] as Unit[]

describe('useProgress 进度与解锁', () => {
  let storage: Storage
  beforeEach(() => { storage = memoryStorage() })

  it('初始只有第一关解锁，后续关卡锁定', () => {
    const p = createProgress(storage, units)
    expect(p.isUnlocked('u1l1')).toBe(true)
    expect(p.isUnlocked('u1l2')).toBe(false)
    expect(p.isUnlocked('u2l1')).toBe(false)
  })

  it('recordResult 记星后解锁下一关（跨单元同样生效）', () => {
    const p = createProgress(storage, units)
    p.recordResult('u1l1', 3)
    expect(p.getStars('u1l1')).toBe(3)
    expect(p.isUnlocked('u1l2')).toBe(true)
    expect(p.isUnlocked('u1l3')).toBe(false)
    p.recordResult('u1l3', 2)
    expect(p.isUnlocked('u2l1')).toBe(true)
  })

  it('重复通关取历史最高星，不会降级', () => {
    const p = createProgress(storage, units)
    p.recordResult('u1l1', 3)
    p.recordResult('u1l1', 1)
    expect(p.getStars('u1l1')).toBe(3)
  })

  it('进度持久化，重建实例后仍读到', () => {
    createProgress(storage, units).recordResult('u1l1', 2)
    const p2 = createProgress(storage, units)
    expect(p2.getStars('u1l1')).toBe(2)
    expect(p2.isUnlocked('u1l2')).toBe(true)
  })

  it('损坏的存储数据降级为空进度，不抛错', () => {
    storage.setItem(STORAGE_KEY, '{{{坏数据')
    const p = createProgress(storage, units)
    expect(p.getStars('u1l1')).toBe(0)
  })

  it('setLevelCompleted 支持设置页手动恢复，星级夹取 0–3', () => {
    const p = createProgress(storage, units)
    p.setLevelCompleted('u1l2', 9)
    expect(p.getStars('u1l2')).toBe(3)
    expect(p.isUnlocked('u1l3')).toBe(true)
    p.clearLevel('u1l2')
    expect(p.getStars('u1l2')).toBe(0)
    expect(p.isUnlocked('u1l3')).toBe(false)
  })

  it('resetAll 清空全部进度', () => {
    const p = createProgress(storage, units)
    p.recordResult('u1l1', 3)
    p.resetAll()
    expect(p.getStars('u1l1')).toBe(0)
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify({}))
  })

  it('未知关卡 id 永远锁定且星为 0', () => {
    const p = createProgress(storage, units)
    expect(p.isUnlocked('不存在')).toBe(false)
    expect(p.getStars('不存在')).toBe(0)
  })
})
