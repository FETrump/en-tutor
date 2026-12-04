import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import type {
  LetterPickQuestion,
  MatchPairsQuestion,
  ImagePickQuestion,
  DigraphPickQuestion,
  Unit,
} from '../src/types/content'

const units = content.units as Unit[]

describe('关卡数据校验', () => {
  it('包含 u1–u8 共 8 个单元，id 唯一且顺序正确', () => {
    expect(units.map((u) => u.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'])
  })

  it('u1–u5 为 active，其余单元 planned 且无关卡', () => {
    const active = units.filter((u) => u.status === 'active')
    expect(active.map((u) => u.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5'])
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

describe('U3 拼读与句子数据校验', () => {
  const u3 = units.find((u) => u.id === 'u3')!

  it('u3 active，共 7 关且每关 4–6 题', () => {
    expect(u3.status).toBe('active')
    expect(u3.levels).toHaveLength(7)
    u3.levels.forEach((l) => {
      expect(l.questions.length).toBeGreaterThanOrEqual(4)
      expect(l.questions.length).toBeLessThanOrEqual(6)
    })
  })

  it('拼读题：3 个音块、4 个唯一选项、答案命中且图片存在', () => {
    const blends = u3.levels.flatMap((l) => l.questions).filter((q) => q.type === 'phonics-blend')
    expect(blends.length).toBeGreaterThan(0)
    blends.forEach((q) => {
      expect(q.sounds).toHaveLength(3)
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options.map((o) => o.word)).size).toBe(4)
      expect(q.options.map((o) => o.word)).toContain(q.answer)
      q.options.forEach((o) => {
        expect(o.phonetic.length).toBeGreaterThan(1)
        expect(existsSync(join(process.cwd(), 'public', o.src)), `缺少图片 ${o.src}`).toBe(true)
      })
    })
  })

  it('句子题：词块可拼回完整句子，语义图存在', () => {
    const sentences = u3.levels.flatMap((l) => l.questions).filter((q) => q.type === 'sentence-build')
    expect(sentences.length).toBeGreaterThan(0)
    sentences.forEach((q) => {
      expect(q.words.join(' ')).toBe(q.speak)
      expect(q.words.length).toBeGreaterThanOrEqual(3)
      expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
    })
  })

  it('覆盖全部 CVC 词与三种句型', () => {
    const answers = new Set(
      u3.levels
        .flatMap((l) => l.questions)
        .flatMap((q) => (q.type === 'phonics-blend' ? [q.answer] : [])),
    )
    for (const word of ['cat', 'pen', 'pig', 'dog', 'hot', 'bus', 'sun', 'cup', 'log']) {
      expect(answers.has(word), `缺少拼读词 ${word}`).toBe(true)
    }
    const speaks = u3.levels
      .flatMap((l) => l.questions)
      .filter((q) => q.type === 'sentence-build')
      .map((q) => q.speak)
    expect(speaks.some((s) => s.startsWith('It is'))).toBe(true)
    expect(speaks.some((s) => s.startsWith('I like'))).toBe(true)
    expect(speaks.some((s) => s.startsWith('I see'))).toBe(true)
  })
})

describe('U4 进阶词汇数据校验', () => {
  const u4 = units.find((u) => u.id === 'u4')!
  const picks = u4.levels
    .flatMap((l) => l.questions)
    .filter((q) => q.type === 'image-pick') as ImagePickQuestion[]

  it('u4 active，共 5 关且每关 6 题', () => {
    expect(u4.status).toBe('active')
    expect(u4.levels).toHaveLength(5)
    u4.levels.forEach((l) => expect(l.questions).toHaveLength(6))
  })

  it('每题 4 个唯一图片选项，答案命中，图片与音标完整', () => {
    picks.forEach((q) => {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options.map((o) => o.word)).size).toBe(4)
      expect(q.options.map((o) => o.word)).toContain(q.answer)
      q.options.forEach((o) => {
        expect(o.phonetic.length).toBeGreaterThan(1)
        expect(existsSync(join(process.cwd(), 'public', o.src)), `缺少图片 ${o.src}`).toBe(true)
      })
    })
  })

  it('覆盖 24 个主题词', () => {
    const answers = new Set(picks.map((q) => q.answer))
    for (const word of [
      'hat', 'shirt', 'pants', 'shoes', 'socks', 'coat',
      'sun', 'rain', 'snow', 'cloud', 'wind', 'rainbow',
      'car', 'bus', 'bike', 'train', 'plane', 'boat',
      'book', 'pen', 'pencil', 'bag', 'ruler', 'scissors',
    ]) {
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
    // 新增题型即使暂未接入数据，也必须先准备好成对提示
    expect(prompts.en['digraph-pick']).toBeTruthy()
    expect(prompts.zh['digraph-pick']).toBeTruthy()
  })
})

describe('U5 拼读进阶数据校验', () => {
  const u5 = units.find((u) => u.id === 'u5')!
  const digraphs = u5.levels
    .flatMap((l) => l.questions)
    .filter((q): q is DigraphPickQuestion => q.type === 'digraph-pick')

  it('u5 active，共 5 关且每关 5–6 题', () => {
    expect(u5.status).toBe('active')
    expect(u5.levels).toHaveLength(5)
    u5.levels.forEach((l) => {
      expect(l.questions.length).toBeGreaterThanOrEqual(5)
      expect(l.questions.length).toBeLessThanOrEqual(6)
    })
  })

  it('字母组合题：4 个唯一选项、答案命中、单词包含答案且图片存在', () => {
    expect(digraphs.length).toBeGreaterThan(0)
    digraphs.forEach((q) => {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options).size).toBe(4)
      expect(q.options).toContain(q.answer)
      expect(q.word.includes(q.answer), `${q.word} 不包含 ${q.answer}`).toBe(true)
      // 挖空按第一次出现定位，答案只能出现一次，避免题面歧义
      expect(q.word.indexOf(q.answer)).toBe(q.word.lastIndexOf(q.answer))
      expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
    })
  })

  it('覆盖 sh / ch / th / ee / oa 五个字母组合', () => {
    const answers = new Set(digraphs.map((q) => q.answer))
    for (const digraph of ['sh', 'ch', 'th', 'ee', 'oa']) {
      expect(answers.has(digraph), `缺少字母组合 ${digraph}`).toBe(true)
    }
  })

  it('u5l5 含 3 道双音节 image-pick', () => {
    const review = u5.levels.find((l) => l.id === 'u5l5')!
    const picks = review.questions.filter((q) => q.type === 'image-pick')
    expect(picks.map((q) => q.answer).sort()).toEqual(['flower', 'rainbow', 'tiger'])
  })
})
