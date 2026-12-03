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
  /** 为 true 时每次进关随机出题顺序（如数字闯关，不按 1-6 固定顺序） */
  shuffle?: boolean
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

/** 音标页的一张音标卡：符号与发音提示 */
export interface Phoneme {
  /** 国际音标符号（不含首尾斜杠），如 "iː" */
  ipa: string
  /**
   * 送给系统语音的发音文本，只用于朗读、不显示在页面上。
   * 用可拼读的近似拼写让语音引擎发出这个音素本身（如 "puh"、"ee"）。
   */
  say: string
  /** 发音提示（中文），帮孩子找到嘴型 */
  tip: string
}

/** 音标分组：单元音、双元音、爆破音…… */
export interface PhonemeGroup {
  key: string
  title: string
  symbols: Phoneme[]
}

export interface PhonemesFile {
  groups: PhonemeGroup[]
}
