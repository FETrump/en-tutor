import { describe, it, expect } from 'vitest'
import { carTier } from '../src/utils/celebration'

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
