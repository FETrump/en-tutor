import { describe, it, expect } from 'vitest'
import { calcStars } from '../src/utils/stars'

describe('calcStars 星级计算', () => {
  it('错误 ≤1 次得 3 星', () => {
    expect(calcStars(0)).toBe(3)
    expect(calcStars(1)).toBe(3)
  })
  it('错误 2–4 次得 2 星', () => {
    expect(calcStars(2)).toBe(2)
    expect(calcStars(4)).toBe(2)
  })
  it('错误 ≥5 次得 1 星（保底，不出现 0 星挫败）', () => {
    expect(calcStars(5)).toBe(1)
    expect(calcStars(99)).toBe(1)
  })
})
