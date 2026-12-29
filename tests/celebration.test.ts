import { describe, it, expect } from 'vitest'
import { carTier, pickReward, decorForUnit, BASE_REWARD, REWARD_POOL } from '../src/utils/celebration'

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
  it('非 3 的倍数连对只返回基础闪电', () => {
    expect(pickReward(0)).toEqual(BASE_REWARD)
    expect(pickReward(1)).toEqual(BASE_REWARD)
    expect(pickReward(2)).toEqual(BASE_REWARD)
    expect(pickReward(4)).toEqual(BASE_REWARD)
    expect(pickReward(Number.NaN)).toEqual(BASE_REWARD)
  })

  it('连对满 3 题返回载具池中的奖励', () => {
    for (const streak of [3, 6, 9]) {
      const reward = pickReward(streak, null, () => 0)
      expect(REWARD_POOL).toContain(reward)
      expect(reward.kind).not.toBe('lightning')
    }
  })

  it('随机抽取不返回上一次的载具，random 边界安全', () => {
    const first = REWARD_POOL[0]
    for (const r of [0, 0.5, 0.999, 1, -1]) {
      const reward = pickReward(3, first.kind, () => r)
      expect(reward.kind).not.toBe(first.kind)
    }
    expect(pickReward(3, null, () => 0)).toBe(REWARD_POOL[0])
    expect(pickReward(3, null, () => 1)).toBe(REWARD_POOL[REWARD_POOL.length - 1])
  })

  it('每个单元道路两侧取 3 个载具并按单元轮换', () => {
    const first = decorForUnit(0).map((r) => r.kind)
    expect(first).toEqual(['helicopter', 'carrier', 'tank'])
    expect(decorForUnit(1).map((r) => r.kind)).toEqual(['carrier', 'tank', 'ship'])
    expect(decorForUnit(7).map((r) => r.kind)).toEqual(['car', 'truck', 'helicopter'])
    expect(decorForUnit(-1).map((r) => r.kind)).toEqual(decorForUnit(1).map((r) => r.kind))
  })
})
