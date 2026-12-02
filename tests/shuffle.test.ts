import { describe, it, expect } from 'vitest'
import { shuffle } from '../src/utils/shuffle'

describe('shuffle', () => {
  it('返回新数组，元素集合不变', () => {
    const src = ['A', 'B', 'C', 'D']
    const out = shuffle(src)
    expect(out).not.toBe(src)
    expect([...out].sort()).toEqual(['A', 'B', 'C', 'D'])
    expect(src).toEqual(['A', 'B', 'C', 'D'])
  })

  it('空数组返回空数组', () => {
    expect(shuffle([])).toEqual([])
  })
})
