/** 英文语速：明显慢于常速，便于儿童听清并模仿 */
const RATE_EN = 0.72
/** 中文语速：比英文稍快，0.72 读中文会拖沓到听不清语义 */
const RATE_ZH = 0.85
/** 英文音调略高，声音更明亮亲切 */
const PITCH_EN = 1.05
const PITCH_ZH = 1
/** 单个字母需加句点，否则部分引擎会把 "A" 读成冠词 /ə/ */
const SINGLE_LETTER = /^[A-Za-z]$/

/** 朗读语言：en 用英文语音，zh 用中文语音 */
export type SpeechLang = 'en' | 'zh'

/** 一段朗读内容，允许中英混排 */
export interface SpeechPart {
  text: string
  /** 缺省按英文处理 */
  lang?: SpeechLang
}

export interface TTS {
  /** 朗读单个英文文本；先取消上一条防止叠音。返回 false 表示环境不支持 */
  speak(text: string): boolean
  /**
   * 按顺序朗读多段文本（如英文指令 + 中文解释 + 题目内容）。
   * 序列内不会取消前一段，由浏览器原生队列衔接；返回 false 表示没有可读内容或环境不支持。
   */
  speakSequence(parts: SpeechPart[]): boolean
  isAvailable(): boolean
}

/** 各语言的语音匹配规则：优先标准口音，其次同语系任意语音 */
const EXACT_LANG: Record<SpeechLang, string> = { en: 'en-us', zh: 'zh-cn' }
const LANG_PREFIX: Record<SpeechLang, string> = { en: 'en', zh: 'zh' }
/** 找不到对应语音时只设 lang 提示，不借用其它语言的 voice */
const FALLBACK_LANG: Record<SpeechLang, string> = { en: 'en-US', zh: 'zh-CN' }

/**
 * 创建 TTS 实例。
 * @param synth 浏览器 speechSynthesis，null 表示环境不支持（降级由调用方处理）
 */
export function createTTS(synth: SpeechSynthesis | null): TTS {
  /**
   * 每次朗读实时挑选语音：部分浏览器首次 getVoices() 返回空，
   * 若只在初始化时缓存，会一直落到系统中文语音，字母就会读成中文发音。
   * 中英文分别挑对应语音，避免中文被英文音色读出怪音。
   */
  function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | null {
    if (!synth) return null
    const voices = synth.getVoices()
    return voices.find((v) => v.lang.toLowerCase() === EXACT_LANG[lang])
      ?? voices.find((v) => v.lang.toLowerCase().startsWith(LANG_PREFIX[lang]))
      ?? null
  }

  if (synth) {
    // 主动调用一次触发语音列表异步加载，并在加载完成后刷新
    synth.getVoices()
    synth.addEventListener?.('voiceschanged', () => { synth.getVoices() })
  }

  function speakSequence(parts: SpeechPart[]): boolean {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    const readable = parts.filter((p) => p.text.trim().length > 0)
    if (!readable.length) return false
    // 只有正在朗读时才取消，避免 Chrome 的 cancel+speak 竞态吞掉新语音；
    // 序列内各段直接排队，不能再 cancel，否则会把前一段掐断。
    if (synth.speaking || synth.pending) synth.cancel()
    for (const part of readable) {
      const lang = part.lang ?? 'en'
      // 单字母补句点只用于英文，中文片段保持原样
      const text = lang === 'en' && SINGLE_LETTER.test(part.text) ? `${part.text}.` : part.text
      const utter = new SpeechSynthesisUtterance(text)
      const voice = pickVoice(lang)
      utter.lang = voice ? voice.lang : FALLBACK_LANG[lang]
      utter.rate = lang === 'zh' ? RATE_ZH : RATE_EN
      utter.pitch = lang === 'zh' ? PITCH_ZH : PITCH_EN
      if (voice) utter.voice = voice
      synth.speak(utter)
    }
    return true
  }

  return {
    speak: (text: string) => speakSequence([{ text }]),
    speakSequence,
    isAvailable: () => synth !== null,
  }
}

let singleton: TTS | null = null

/** 应用内全局朗读单例 */
export function useTTS(): TTS {
  if (!singleton) {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis ?? null : null
    singleton = createTTS(synth)
  }
  return singleton
}
