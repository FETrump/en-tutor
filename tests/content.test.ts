import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import type { LetterPickQuestion, MatchPairsQuestion, ImagePickQuestion, Unit } from '../src/types/content'

const units = content.units as Unit[]

describe('关卡数据校验', () => {
  it('包含 u1–u8 共 8 个单元，id 唯一且顺序正确', () => {
    expect(units.map((u) => u.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'])
  })

  it('首期 u1、u2 为 active，其余单元 planned 且无关卡', () => {
    const active = units.filter((u) => u.status === 'active')
    expect(active.map((u) => u.id)).toEqual(['u1', 'u2'])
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
        } else if (q.type === 'match-pairs') {
          q.pairs.forEach(([left]) => letters.add(left.toUpperCase()))
        }
      })
    })
    expect([...letters].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  })
})

describe('U2 听音选图数据校验', () => {
  const u2 = units.find((u) => u.id === 'u2')!
  const picks = u2.levels
    .flatMap((l) => l.questions)
    .filter((q) => q.type === 'image-pick') as ImagePickQuestion[]

  it('u2 共 8 关且每关 4–6 题', () => {
    expect(u2.levels).toHaveLength(8)
    u2.levels.forEach((l) => {
      expect(l.questions.length).toBeGreaterThanOrEqual(4)
      expect(l.questions.length).toBeLessThanOrEqual(6)
    })
  })

  it('每题 4 个图片选项、word 唯一、answer 命中选项、朗读文本非空', () => {
    expect(picks.length).toBeGreaterThan(0)
    picks.forEach((q) => {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options.map((o) => o.word)).size).toBe(4)
      expect(q.options.map((o) => o.word)).toContain(q.answer)
      expect(q.speak.length).toBeGreaterThan(0)
      expect(typeof q.phonics).toBe('string')
      expect((q.phonics ?? '').length).toBeGreaterThan(0)
      q.options.forEach((o) => {
        // 每个图片选项都要有完整音标，界面上显示为 /.../ 而不是首字母
        expect(typeof o.phonetic, `${o.word} 缺少音标`).toBe('string')
        expect(o.phonetic.length, `${o.word} 音标过短`).toBeGreaterThan(1)
        expect(o.phonetic, `${o.word} 音标不应等于首字母`).not.toBe(o.word.charAt(0).toUpperCase())
      })
    })
  })

  it('所有图片路径都指向存在的本地文件', () => {
    picks.forEach((q) => {
      q.options.forEach((o) => {
        expect(o.src.startsWith('/emoji/')).toBe(true)
        const file = join(process.cwd(), 'public', o.src)
        expect(existsSync(file), `缺少图片 ${o.src}`).toBe(true)
      })
    })
  })

  it('U2 覆盖全部主题词（动物/水果/颜色/数字/身体/家庭）', () => {
    const answers = new Set(picks.map((q) => q.answer))
    for (const word of ['cat', 'dog', 'bird', 'fish', 'duck', 'rabbit', 'tiger', 'monkey', 'elephant',
      'apple', 'banana', 'orange', 'grape', 'pear', 'strawberry', 'watermelon',
      'red', 'blue', 'yellow', 'green', 'pink', 'black',
      'one', 'two', 'three', 'four', 'five', 'six',
      'eye', 'ear', 'nose', 'mouth', 'hand', 'foot',
      'baby', 'boy', 'girl', 'man', 'woman']) {
      expect(answers.has(word), `缺少主题词 ${word}`).toBe(true)
    }
  })
})

describe('单元与关卡图标', () => {
  it('active 单元都有本地图标文件', () => {
    units.filter((u) => u.status === 'active').forEach((u) => {
      expect(u.icon, `单元 ${u.id} 缺少 icon`).toBeTruthy()
      expect(u.icon!.startsWith('/emoji/')).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', u.icon!)), `缺少图标 ${u.icon}`).toBe(true)
    })
  })

  it('每个关卡都有图标，图片图标文件必须存在', () => {
    units.flatMap((u) => u.levels).forEach((level) => {
      expect(level.icon, `关卡 ${level.id} 缺少 icon`).toBeTruthy()
      if (level.icon.startsWith('/emoji/')) {
        expect(existsSync(join(process.cwd(), 'public', level.icon)), `缺少图标 ${level.icon}`).toBe(true)
      } else {
        // 文本图标只允许短标记（如 A、Aa），避免把整句标题塞进圆钮
        expect(level.icon.length).toBeLessThanOrEqual(2)
      }
    })
  })
})

describe('双语提示', () => {
  it('中英文提示 key 完全一致，且覆盖全部已用题型', () => {
    const en = Object.keys(prompts.en).sort()
    const zh = Object.keys(prompts.zh).sort()
    expect(zh).toEqual(en)
    const used = new Set(units.flatMap((u) => u.levels).flatMap((l) => l.questions.map((q) => q.type)))
    used.forEach((type) => {
      expect(prompts.zh[type as keyof typeof prompts.zh], `缺少提示 ${type}`).toBeTruthy()
      expect(prompts.en[type as keyof typeof prompts.en], `缺少英文提示 ${type}`).toBeTruthy()
    })
    // 新增题型即使暂未接入数据，也必须先准备好成对提示
    expect(prompts.en['phonics-blend']).toBeTruthy()
    expect(prompts.zh['phonics-blend']).toBeTruthy()
    expect(prompts.en['sentence-build']).toBeTruthy()
    expect(prompts.zh['sentence-build']).toBeTruthy()
  })
})
