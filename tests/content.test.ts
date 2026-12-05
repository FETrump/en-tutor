import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import type {
  LetterPickQuestion,
  MatchPairsQuestion,
  ImagePickQuestion,
  SentenceBuildQuestion,
  Unit,
} from '../src/types/content'

const units = content.units as Unit[]

describe('关卡数据校验', () => {
  it('包含字母、单词、句子与复习共 20 个单元，id 唯一且按循序渐进排序', () => {
    expect(units.map((u) => u.id)).toEqual([
      'u1', 'u2', 'u3', 'u4', 'u5', 'u5a', 'u5b', 'u5c', 'u5d',
      'u6', 'u15', 'u16',
      'u9', 'u10', 'u11', 'u12', 'u13', 'u14',
      'u7', 'u8',
    ])
  })

  it('全部单元均为 active 且都有关卡', () => {
    expect(units.every((u) => u.status === 'active')).toBe(true)
    units.forEach((u) => expect(u.levels.length).toBeGreaterThan(0))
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

describe('U5 生活单词数据校验', () => {
  const u5 = units.find((u) => u.id === 'u5')!
  const picks = u5.levels
    .flatMap((l) => l.questions)
    .filter((q): q is ImagePickQuestion => q.type === 'image-pick')

  it('u5 active，共 4 关且每关 6 题', () => {
    expect(u5.status).toBe('active')
    expect(u5.levels).toHaveLength(4)
    u5.levels.forEach((l) => expect(l.questions).toHaveLength(6))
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

  it('覆盖新增生活词汇', () => {
    const answers = new Set(picks.map((q) => q.answer))
    for (const word of [
      'tree', 'flower', 'seed', 'earth', 'star', 'cloud',
      'cheese', 'cherry', 'strawberry', 'watermelon', 'pear', 'grape',
      'sheep', 'shark', 'chick', 'chicken', 'cheetah', 'goat',
      'bee', 'ship', 'cup', 'lock', 'log', 'hot',
    ]) {
      expect(answers.has(word), `缺少生活词 ${word}`).toBe(true)
    }
  })
})

describe('生活扩展单元数据校验', () => {
  const expected: Record<string, string[]> = {
    u5a: ['mother', 'father', 'sister', 'brother', 'baby', 'family', 'grandma', 'grandpa'],
    u5b: ['house', 'door', 'window', 'bed', 'chair', 'clock', 'key', 'lamp'],
    u5c: ['spoon', 'fork', 'plate', 'bowl', 'cup', 'soap', 'towel', 'toothbrush'],
    u5d: ['run', 'jump', 'walk', 'sleep', 'read', 'play', 'happy', 'sad'],
  }

  for (const [id, words] of Object.entries(expected)) {
    const unit = units.find((u) => u.id === id)!
    const picks = unit.levels
      .flatMap((l) => l.questions)
      .filter((q): q is ImagePickQuestion => q.type === 'image-pick')

    it(`${id} active，共 2 关且每关 6 题`, () => {
      expect(unit.status).toBe('active')
      expect(unit.levels).toHaveLength(2)
      unit.levels.forEach((l) => expect(l.questions).toHaveLength(6))
    })

    it(`${id} 图片选项、答案与音标完整`, () => {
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

    it(`${id} 覆盖主题词`, () => {
      const answers = new Set(picks.map((q) => q.answer))
      for (const word of words) {
        expect(answers.has(word), `缺少单词 ${word}`).toBe(true)
      }
    })
  }
})

describe('U9–U16 单词与句子混合单元', () => {
  const expectedWords: Record<string, string[]> = {
    u9: [
      'bread', 'milk', 'water', 'egg', 'rice', 'cake', 'cookie', 'candy', 'juice', 'tea',
      'pizza', 'hamburger', 'noodles', 'soup', 'corn', 'carrot', 'tomato', 'potato', 'onion', 'lemon', 'peach', 'pineapple',
    ],
    u11: [
      'cow', 'horse', 'mouse', 'frog', 'snake', 'turtle', 'lion', 'bear', 'panda', 'fox', 'whale',
      'dolphin', 'penguin', 'owl', 'crab', 'butterfly', 'ant', 'spider', 'ladybug', 'dinosaur', 'giraffe', 'kangaroo',
    ],
    u13: [
      'sofa', 'toilet', 'bathtub', 'broom', 'box', 'doll', 'gift', 'balloon', 'phone', 'computer', 'tv',
      'camera', 'knife', 'bottle', 'candle', 'mirror', 'taxi', 'truck', 'rocket', 'helicopter', 'umbrella', 'moon',
    ],
    u15: [
      'I', 'you', 'he', 'she', 'we', 'they', 'seven', 'eight', 'nine', 'ten', 'purple',
      'brown', 'white', 'dress', 'gloves', 'scarf', 'boots', 'cap', 'glasses', 'watch', 'heart',
    ],
  }

  it('新增单元按「单词-句子」交替排列', () => {
    const ids = ['u9', 'u10', 'u11', 'u12', 'u13', 'u14', 'u15', 'u16']
    ids.forEach((id, index) => {
      const unit = units.find((u) => u.id === id)!
      const types = new Set(unit.levels.flatMap((l) => l.questions.map((q) => q.type)))
      expect(types, `${id} 题型不符合交替规则`).toEqual(new Set([index % 2 === 0 ? 'image-pick' : 'sentence-build']))
    })
  })

  for (const [id, words] of Object.entries(expectedWords)) {
    const unit = units.find((u) => u.id === id)!

    it(`${id} active，共 4 关且覆盖常用词`, () => {
      expect(unit.status).toBe('active')
      expect(unit.levels).toHaveLength(4)
      const picks = unit.levels
        .flatMap((l) => l.questions)
        .filter((q): q is ImagePickQuestion => q.type === 'image-pick')
      const answers = new Set(picks.map((q) => q.answer))
      for (const word of words) {
        expect(answers.has(word), `${id} 缺少单词 ${word}`).toBe(true)
      }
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
  }

  it('新增句子单元每关 6 题，词块可拼回句子且图片存在', () => {
    for (const id of ['u10', 'u12', 'u14', 'u16']) {
      const unit = units.find((u) => u.id === id)!
      expect(unit.status).toBe('active')
      expect(unit.levels).toHaveLength(2)
      unit.levels.forEach((l) => expect(l.questions).toHaveLength(6))
      const sentences = unit.levels
        .flatMap((l) => l.questions)
        .filter((q): q is SentenceBuildQuestion => q.type === 'sentence-build')
      expect(sentences).toHaveLength(12)
      sentences.forEach((q) => {
        expect(q.words.join(' ')).toBe(q.speak)
        expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
        expect(q.zh?.length ?? 0).toBeGreaterThan(0)
      })
    }
  })
})

describe('U6 句子进阶数据校验', () => {
  const u6 = units.find((u) => u.id === 'u6')!
  const questions = u6.levels.flatMap((l) => l.questions)
  const sentences = questions.filter((q): q is SentenceBuildQuestion => q.type === 'sentence-build')
  const picks = questions.filter((q): q is ImagePickQuestion => q.type === 'image-pick')

  it('u6 active，共 5 关且每关 6 题', () => {
    expect(u6.status).toBe('active')
    expect(u6.levels).toHaveLength(5)
    u6.levels.forEach((l) => expect(l.questions).toHaveLength(6))
  })

  it('每关先看图学词，再练短句', () => {
    u6.levels.forEach((l) => {
      expect(l.questions.filter((q) => q.type === 'image-pick').length).toBeGreaterThanOrEqual(2)
      expect(l.questions.filter((q) => q.type === 'sentence-build').length).toBeGreaterThanOrEqual(3)
    })
    picks.forEach((q) => {
      expect(new Set(q.options.map((o) => o.word)).size).toBe(4)
      expect(q.options.map((o) => o.word)).toContain(q.answer)
    })
  })

  it('句子题：词块可拼回完整句子，语义图存在，句子不超过 5 个词', () => {
    expect(sentences.length).toBeGreaterThan(0)
    sentences.forEach((q) => {
      expect(q.words.join(' ')).toBe(q.speak)
      expect(q.words.length).toBeGreaterThanOrEqual(3)
      expect(q.words.length).toBeLessThanOrEqual(5)
      expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
    })
  })

  it('覆盖 I am / I have / I see / I like 四类短句', () => {
    const speaks = sentences.map((q) => q.speak)
    expect(speaks.some((s) => s.startsWith('I am'))).toBe(true)
    expect(speaks.some((s) => s.startsWith('I have'))).toBe(true)
    expect(speaks.some((s) => s.startsWith('I see'))).toBe(true)
    expect(speaks.some((s) => s.startsWith('I like'))).toBe(true)
  })
})

describe('U7 小故事阅读数据校验', () => {
  const u7 = units.find((u) => u.id === 'u7')!
  const sentences = u7.levels
    .flatMap((l) => l.questions)
    .filter((q): q is SentenceBuildQuestion => q.type === 'sentence-build')

  it('u7 active，共 5 关且每关 6 题', () => {
    expect(u7.status).toBe('active')
    expect(u7.levels).toHaveLength(5)
    u7.levels.forEach((l) => expect(l.questions).toHaveLength(6))
  })

  it('故事句子：词块可拼回完整句子，语义图存在', () => {
    expect(sentences.length).toBe(30)
    sentences.forEach((q) => {
      expect(q.words.join(' ')).toBe(q.speak)
      expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
    })
  })
})

describe('U8 半年总复习数据校验', () => {
  const u8 = units.find((u) => u.id === 'u8')!
  const questions = u8.levels.flatMap((l) => l.questions)

  it('u8 active，共 5 关且每关 6 题', () => {
    expect(u8.status).toBe('active')
    expect(u8.levels).toHaveLength(5)
    u8.levels.forEach((l) => expect(l.questions).toHaveLength(6))
  })

  it('混合覆盖字母、图片、拼读、句子与配对题型', () => {
    const types = new Set<string>(questions.map((q) => q.type))
    for (const type of ['letter-pick', 'image-pick', 'phonics-blend', 'sentence-build', 'match-pairs']) {
      expect(types.has(type), `缺少题型 ${type}`).toBe(true)
    }
  })

  it('图片/拼读/句子题数据完整，图片与音标齐全', () => {
    questions.forEach((q) => {
      if (q.type === 'image-pick') {
        expect(q.options).toHaveLength(4)
        expect(new Set(q.options.map((o) => o.word)).size).toBe(4)
        expect(q.options.map((o) => o.word)).toContain(q.answer)
        q.options.forEach((o) => {
          expect(o.phonetic.length).toBeGreaterThan(1)
          expect(existsSync(join(process.cwd(), 'public', o.src)), `缺少图片 ${o.src}`).toBe(true)
        })
      } else if (q.type === 'phonics-blend') {
        expect(q.sounds).toHaveLength(3)
        expect(q.options.map((o) => o.word)).toContain(q.answer)
        q.options.forEach((o) => {
          expect(existsSync(join(process.cwd(), 'public', o.src)), `缺少图片 ${o.src}`).toBe(true)
        })
      } else if (q.type === 'sentence-build') {
        expect(q.words.join(' ')).toBe(q.speak)
        expect(existsSync(join(process.cwd(), 'public', q.image.src)), `缺少图片 ${q.image.src}`).toBe(true)
      }
    })
  })
})

describe('词汇先行校验', () => {
  const STOPWORDS = new Set([
    'a', 'an', 'the', 'i', 'you', 'it', 'is', 'am', 'are', 'this', 'my', 'your',
    'see', 'have', 'has', 'like', 'likes', 'can', 'and', 'to', 'we', 'go',
    'they', 'do', 'does', 'yes', 'no', 'not', 'in', 'on', 'at', 'of', 'with',
    'for', 'up', 'down', 'here', 'there', 'what', 's', 't',
  ])

  it('后续单元句子中的内容词都在前面单元学过', () => {
    const learned = new Set<string>()
    for (const unit of units) {
      for (const level of unit.levels) {
        for (const q of level.questions) {
          if (q.type === 'sentence-build') {
            const tokens = q.speak.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)
            for (const token of tokens) {
              if (STOPWORDS.has(token)) continue
              const singular = token.endsWith('s') ? token.slice(0, -1) : token
              expect(
                learned.has(token) || learned.has(singular),
                `${unit.id} 句子 "${q.speak}" 中的单词 ${token} 未在前面的单元学过`,
              ).toBe(true)
            }
          } else if (q.type === 'image-pick') {
            learned.add(q.answer)
          } else if (q.type === 'phonics-blend') {
            learned.add(q.answer)
          } else if (q.type === 'digraph-pick') {
            learned.add(q.word)
          }
        }
      }
    }
  })
})
