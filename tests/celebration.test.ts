import { describe, it, expect } from 'vitest'
import {
  carTier,
  pickReward,
  decorForUnit,
  cheerForLevel,
  CHEER_POOL,
  REWARD_POOL,
} from '../src/utils/celebration'

describe('小汽车庆祝动画等级', () => {
  it('按累计通关关卡数逐级提升，最高 4 级', () => {
    expect(carTier(0)).toBe(1)
    expect(carTier(1)).toBe(1)
    expect(carTier(20)).toBe(1)
    expect(carTier(21)).toBe(2)
    expect(carTier(40)).toBe(2)
    expect(carTier(41)).toBe(3)
    expect(carTier(60)).toBe(3)
    expect(carTier(61)).toBe(4)
    expect(carTier(78)).toBe(4)
  })

  it('非法输入回落到 1 级', () => {
    expect(carTier(-5)).toBe(1)
    expect(carTier(Number.NaN)).toBe(1)
  })
})

describe('闯关奖励动画规则', () => {
  it('非 3 的倍数连对不播放奖励动画', () => {
    expect(pickReward(0)).toBeNull()
    expect(pickReward(1)).toBeNull()
    expect(pickReward(2)).toBeNull()
    expect(pickReward(4)).toBeNull()
    expect(pickReward(Number.NaN)).toBeNull()
  })

  it('连对满 3 题返回载具池中的奖励', () => {
    for (const streak of [3, 6, 9]) {
      const reward = pickReward(streak, null, () => 0)
      expect(REWARD_POOL).toContain(reward)
      expect(reward?.kind).not.toBe('lightning')
    }
  })

  it('随机抽取不返回上一次的载具，random 边界安全', () => {
    const first = REWARD_POOL[0]
    for (const r of [0, 0.5, 0.999, 1, -1]) {
      const reward = pickReward(3, first.kind, () => r)
      expect(reward?.kind).not.toBe(first.kind)
    }
    expect(pickReward(3, null, () => 0)).toBe(REWARD_POOL[0])
    expect(pickReward(3, null, () => 1)).toBe(REWARD_POOL[REWARD_POOL.length - 1])
  })

  it('结算页激励图标按关卡顺序在池中轮换，非法输入回落第一个', () => {
    expect(cheerForLevel(0)).toBe(CHEER_POOL[0])
    expect(cheerForLevel(1)).toBe(CHEER_POOL[1])
    expect(cheerForLevel(CHEER_POOL.length)).toBe(CHEER_POOL[0])
    expect(cheerForLevel(-1)).toBe(CHEER_POOL[1])
    expect(cheerForLevel(Number.NaN)).toBe(CHEER_POOL[0])
  })

  it('每个单元道路两侧取 4 个不同载具并按单元轮换', () => {
    const first = decorForUnit(0).map((r) => r.kind)
    expect(first).toEqual(['helicopter', 'carrier', 'tank', 'ship'])
    expect(new Set(first).size).toBe(4)
    const second = decorForUnit(1).map((r) => r.kind)
    expect(second).toEqual(['rocket', 'plane', 'train', 'car'])
    expect(second.some((kind) => first.includes(kind))).toBe(false)
    expect(decorForUnit(7).map((r) => r.kind)).toEqual(['tank', 'ship', 'rocket', 'plane'])
    expect(decorForUnit(-1).map((r) => r.kind)).toEqual(second)
    for (const decor of decorForUnit(0)) {
      expect(REWARD_POOL).toContain(decor)
    }
    expect(decorForUnit(0, 2)).toHaveLength(2)
    expect(decorForUnit(0, 3)).toHaveLength(3)
    expect(decorForUnit(0, 99)).toHaveLength(4)
    expect(decorForUnit(0, 0)).toHaveLength(1)
  })
})
