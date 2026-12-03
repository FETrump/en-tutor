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

/** 听音选图题的一个图片选项 */
export interface ImagePickOption {
  /** 唯一标识，同时是正确答案匹配值 */
  word: string
  /** 本地图片路径，如 /emoji/cat.svg */
  src: string
  /** 中文释义，用于无障碍朗读与测试定位 */
  alt: string
  /** 国际音标（不含首尾斜杠），如 "kæt"；界面渲染为 /kæt/ */
  phonetic: string
}

/** 听音选图题：朗读 speak（可先念首字母 phonics），从 4 张图中点选 */
export interface ImagePickQuestion {
  type: 'image-pick'
  speak: string
  phonics?: string
  options: ImagePickOption[]
  answer: string
}

export type Question = LetterPickQuestion | MatchPairsQuestion | ImagePickQuestion

export interface Level {
  id: string
  title: string
  /** 关卡图标：/emoji/xxx.svg 本地图片，或 "A"、"Aa" 这类最多 2 字符的短文本 */
  icon: string
  questions: Question[]
}

export type UnitStatus = 'active' | 'planned'

export interface Unit {
  id: string
  title: string
  subtitle: string
  color: string
  /** 单元头部图标，规则同 Level.icon；planned 单元可省略 */
  icon?: string
  status: UnitStatus
  levels: Level[]
}

export interface ContentFile {
  version: number
  units: Unit[]
}
