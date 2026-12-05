import { describe, it, expect } from 'vitest'
import content from '../src/content/units.json'
import phonemes from '../src/content/phonemes.json'
import type { PhonemeGroup, Unit } from '../src/types/content'
import { collectPhonemes, collectPhonicsWords, countTotalWords } from '../src/utils/phonics'

const groups = phonemes.groups as PhonemeGroup[]
const units = content.units as Unit[]

describe('音标数据', () => {
  it('收录完整的 48 个国际音标，符号不重复', () => {
    const symbols = collectPhonemes(groups)
    const ipas = symbols.map((s) => s.ipa)

    expect(symbols).toHaveLength(48)
    expect(new Set(ipas).size).toBe(48)
  })

  it('按单元音、双元音、辅音分组且数量正确', () => {
    expect(groups.map((g) => g.title)).toEqual([
      '单元音',
      '双元音',
      '爆破音',
      '摩擦音',
      '破擦音',
      '鼻音',
      '舌侧音',
      '半元音',
    ])
    expect(groups.map((g) => g.symbols.length)).toEqual([12, 8, 6, 10, 6, 3, 1, 2])
  })

  it('每个音标都有只用于朗读的发音文本与发音提示', () => {
    collectPhonemes(groups).forEach((symbol) => {
      expect(symbol.ipa.length, '缺少音标符号').toBeGreaterThan(0)
      expect(symbol.say.trim().length, `${symbol.ipa} 缺少发音文本`).toBeGreaterThan(0)
      expect(symbol.tip.length, `${symbol.ipa} 缺少发音提示`).toBeGreaterThan(0)
      // 音标页只学音，不再挂例词
      expect(symbol, `${symbol.ipa} 不应带例词`).not.toHaveProperty('word')
      expect(symbol, `${symbol.ipa} 不应带中文释义`).not.toHaveProperty('zh')
    })
  })
})

describe('单词统计工具', () => {
  it('收集全部图片题单词并去重、按字母序排列', () => {
    const words = collectPhonicsWords(units)
    const names = words.map((w) => w.word)

    // 同一个单词会出现在多道题的选项里，统计时只能算一次
    expect(new Set(names).size).toBe(names.length)
    expect(names.filter((name) => name === 'cat')).toHaveLength(1)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
  })

  it('统计所有题型答案中的唯一单词总数', () => {
    expect(countTotalWords(units)).toBe(113)
    expect(countTotalWords(units)).toBe(collectPhonicsWords(units).length)
  })

  it('每张单词卡都有音标、中文释义与本地图片', () => {
    collectPhonicsWords(units).forEach((word) => {
      expect(word.phonetic.length, `${word.word} 缺少音标`).toBeGreaterThan(0)
      expect(word.alt.length, `${word.word} 缺少中文释义`).toBeGreaterThan(0)
      expect(word.src.startsWith('/emoji/'), `${word.word} 图片不是本地路径`).toBe(true)
    })
  })
})
