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

/** 拼读合成题的一个音块 */
export interface PhonicsSound {
  /** 国际音标符号，不含首尾斜杠，如 "k" */
  ipa: string
  /** 送给系统语音的近似拼写，如 "kuh"；只用于朗读、不显示 */
  say: string
}

/** 拼读合成题：听 3 个音块并合起来，再从 4 张图中选出单词 */
export interface PhonicsBlendQuestion {
  type: 'phonics-blend'
  /** 完整单词，用于「合起来读」与自动朗读结尾 */
  speak: string
  /** 按单词发音顺序排列的 3 个音块 */
  sounds: PhonicsSound[]
  options: ImagePickOption[]
  answer: string
}

/** 点词成句题：按正确顺序点击打乱的词块 */
export interface SentenceBuildQuestion {
  type: 'sentence-build'
  /** 完整句子，含句末标点，如 "It is a cat." */
  speak: string
  /** 正确顺序的词块；最后一块可带标点 */
  words: string[]
  /** 语义提示图，使用本地素材 */
  image: { src: string; alt: string }
  /** 句子的中文解释，显示在检查通过的底部反馈里 */
  zh?: string
}

/** 字母组合题：听单词，从 4 个字母组合中选出它包含的那个 */
export interface DigraphPickQuestion {
  type: 'digraph-pick'
  /** 要学习和朗读的完整单词，如 "ship" */
  word: string
  /** 图片提示，使用本地素材 */
  image: { src: string; alt: string }
  /** 4 个字母组合选项，如 ["sh", "ch", "th", "ee"] */
  options: string[]
  /** 正确字母组合，必须是 word 的子串 */
  answer: string
}

/** 选项题作答状态：检查前 / 检查通过 / 检查错误（用于高亮反馈） */
export type AnswerStatus = 'idle' | 'correct' | 'wrong'

export type Question =
  | LetterPickQuestion
  | MatchPairsQuestion
  | ImagePickQuestion
  | PhonicsBlendQuestion
  | SentenceBuildQuestion
  | DigraphPickQuestion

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
