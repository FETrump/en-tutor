import type { Phoneme, PhonemeGroup, Unit } from '../types/content'

/** 单词统计用的一张单词卡：单词、音标、中文释义与本地配图 */
export interface PhonicsWord {
  word: string
  /** 国际音标（不含首尾斜杠），如 "kæt" */
  phonetic: string
  /** 中文释义，用于无障碍朗读 */
  alt: string
  src: string
  /** 首字母大写，用于分组 */
  letter: string
}

export interface PhonicsGroup {
  letter: string
  words: PhonicsWord[]
}

/**
 * 从关卡数据里收集所有听音选图的单词并去重。
 * 单词会重复出现在不同题目的选项里，这里按 word 只保留第一次出现的卡片，
 * 因此新增单元或单词后音标页自动接入，不需要改 UI。
 */
export function collectPhonicsWords(units: Unit[]): PhonicsWord[] {
  const words = new Map<string, PhonicsWord>()
  for (const unit of units) {
    for (const level of unit.levels) {
      for (const question of level.questions) {
        if (question.type !== 'image-pick') continue
        for (const option of question.options) {
          if (words.has(option.word)) continue
          words.set(option.word, {
            word: option.word,
            phonetic: option.phonetic,
            alt: option.alt,
            src: option.src,
            letter: option.word.charAt(0).toUpperCase(),
          })
        }
      }
    }
  }
  return [...words.values()].sort((a, b) => a.word.localeCompare(b.word))
}

/**
 * 统计所有关卡里作为答案出现过的唯一单词数（图片、拼读、字母组合），
 * 用于「我的」页展示单词总数；新增单元或单词后自动更新。
 */
export function countTotalWords(units: Unit[]): number {
  const words = new Set<string>()
  for (const unit of units) {
    for (const level of unit.levels) {
      for (const question of level.questions) {
        if (question.type === 'image-pick' || question.type === 'phonics-blend') {
          words.add(question.answer)
        } else if (question.type === 'digraph-pick') {
          words.add(question.word)
        }
      }
    }
  }
  return words.size
}

/** 按首字母分组，组内保持字母序，组间按 A–Z 排列 */
export function groupPhonicsWords(words: PhonicsWord[]): PhonicsGroup[] {
  const groups = new Map<string, PhonicsWord[]>()
  for (const word of words) {
    const group = groups.get(word.letter)
    if (group) group.push(word)
    else groups.set(word.letter, [word])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([letter, list]) => ({ letter, words: list }))
}

/** 把所有分组的音标摊平，便于统计总数与校验 */
export function collectPhonemes(groups: PhonemeGroup[]): Phoneme[] {
  return groups.flatMap((group) => group.symbols)
}
