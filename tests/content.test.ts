import { describe, it, expect } from 'vitest'
import content from '../src/content/units.json'
import type { LetterPickQuestion, MatchPairsQuestion, Unit } from '../src/types/content'

const units = content.units as Unit[]

describe('关卡数据校验', () => {
  it('包含 u1–u8 共 8 个单元，id 唯一且顺序正确', () => {
    expect(units.map((u) => u.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'])
  })

  it('首期只有 u1 为 active，其余单元 planned 且无关卡', () => {
    const active = units.filter((u) => u.status === 'active')
    expect(active.map((u) => u.id)).toEqual(['u1'])
    units.filter((u) => u.status === 'planned').forEach((u) => {
      expect(u.levels).toEqual([])
    })
  })

  it('每个 active 单元关卡 id 全局唯一，且每关 4–6 题', () => {
    const ids = units.flatMap((u) => u.levels.map((l) => l.id))
    expect(new Set(ids).size).toBe(ids.length)
    units.flatMap((u) => u.levels).forEach((level) => {
      expect(level.questions.length).toBeGreaterThanOrEqual(4)
      expect(level.questions.length).toBeLessThanOrEqual(6)
    })
  })

  it('letter-pick 题：选项 4 个不重复，答案在选项内，朗读文本非空', () => {
    const picks = units
      .flatMap((u) => u.levels)
      .flatMap((l) => l.questions)
      .filter((q) => q.type === 'letter-pick') as LetterPickQuestion[]
    picks.forEach((q) => {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options).size).toBe(4)
      expect(q.options).toContain(q.answer)
      expect(q.speak.length).toBeGreaterThan(0)
    })
  })

  it('match-pairs 题：恰好 4 对，且单元内全部覆盖', () => {
    const matches = units
      .flatMap((u) => u.levels)
      .flatMap((l) => l.questions)
      .filter((q) => q.type === 'match-pairs') as MatchPairsQuestion[]
    matches.forEach((q) => {
      expect(q.pairs).toHaveLength(4)
    })
  })

  it('U1 七个关卡覆盖 A–Z 全部 26 个大写字母（认读+配对）', () => {
    const u1 = units[0]
    const letters = new Set<string>()
    u1.levels.forEach((level) => {
      level.questions.forEach((q) => {
        if (q.type === 'letter-pick') {
          letters.add(q.answer.toUpperCase())
        } else {
          q.pairs.forEach(([left]) => letters.add(left.toUpperCase()))
        }
      })
    })
    expect([...letters].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  })
})
