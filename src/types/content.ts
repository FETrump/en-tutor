/** 听音选字母题：朗读 speak，从 4 个选项中点选 answer */
export interface LetterPickQuestion {
  type: 'letter-pick'
  speak: string
  options: string[]
  answer: string
}

/** 大小写配对题：4 对字母，左列大写/右列小写（组件内打乱右列） */
export interface MatchPairsQuestion {
  type: 'match-pairs'
  pairs: [string, string][]
}

export type Question = LetterPickQuestion | MatchPairsQuestion

export interface Level {
  id: string
  title: string
  questions: Question[]
}

export type UnitStatus = 'active' | 'planned'

export interface Unit {
  id: string
  title: string
  subtitle: string
  color: string
  status: UnitStatus
  levels: Level[]
}

export interface ContentFile {
  version: number
  units: Unit[]
}
