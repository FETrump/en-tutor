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

/** 朗读选项：rate 为基础语速的倍数（1 为常速，0.7 为慢速） */
export interface SpeakOptions {
  rate?: number
}

/** 一段朗读内容，允许中英混排 */
export interface SpeechPart {
  text: string
  /** 缺省按英文处理 */
  lang?: SpeechLang
}

export interface TTS {
  /** 朗读单个英文文本；先取消上一条防止叠音。返回 false 表示环境不支持 */
  speak(text: string, options?: SpeakOptions): boolean
  /**
   * 按顺序朗读多段文本（如英文指令 + 中文解释 + 题目内容）。
   * 每段等上一段结束再发，避免部分引擎在队列中切换音色时沿用上一段的声音。
   * @param onEnd 全部读完后回调，供播放按钮收起「正在播放」动画
   * @param options 变速选项，rate 为基础语速倍数
   */
  speakSequence(parts: SpeechPart[], onEnd?: () => void, options?: SpeakOptions): boolean
  /** 立刻停止当前朗读并丢弃排队中的片段，用于音频与系统语音互相接管 */
  cancel(): void
  isAvailable(): boolean
}

/**
 * 中文女声名单：各家系统命名不统一，只能按名字识别。
 * 系统默认的 zh-CN 语音经常是机械男声（如 Yunxi/Kangkang），听起来含糊，所以优先女声。
 */
const FEMALE_ZH = /xiaoxiao|xiaoyi|xiaomo|xiaohan|xiaoshuang|huihui|yaoyao|ting-?ting|mei-?jia|hsiaochen|hsiaoyu|sinji|婷婷|晓晓|晓伊|慧慧|瑶瑶|美佳|普通话|女声|female/i
/** 常见中文男声，仅用于降权，绝不排除（设备只装了男声时仍要能读） */
const MALE_ZH = /yunxi|yunyang|yunjian|yunze|yunhao|kangkang|li-?mu|yushu|云希|云扬|云健|云泽|康康|男声|male/i
/** 神经网络音色通常更自然清晰，同等条件下优先 */
const NEURAL = /natural|online|neural|premium|enhanced/i

/**
 * Safari / iOS 上听起来自然、适合儿童跟读的英文音色，按推荐顺序排列。
 * 数组越靠前得分越高：Samantha 是 iOS/macOS 的默认优质女声，
 * Ava / Allison / Susan 等需要用户在系统里下载，一旦存在通常比默认音色更清晰。
 */
const PREFERRED_EN: RegExp[] = [
  /samantha/i,
  /ava/i,
  /allison/i,
  /susan/i,
  /nicky/i,
  /zoe/i,
  /serena/i,
  /karen/i,
  /moira/i,
  /tessa/i,
  /fiona/i,
  /aria/i,
  /jenny/i,
  /michelle/i,
  /emily/i,
  /olivia/i,
  /google us english/i,
]
/** 机械音或趣味音效：能读清楚，但不像老师在说话，仅降权不排除 */
const NOVELTY_EN = /fred|albert|junior|ralph|kathy|princess|whisper|zarvox|bells|bubbles|trinoids|deranged|hysterical|cellos|good news|bad news|bahh|boing|jester|superstar|wobble|grandma|grandpa|pipe organ/i

/** 统一语音 lang 写法：部分浏览器返回 zh_CN、zh-Hans-CN 等变体 */
function normalizeLang(lang: string): string {
  return lang.toLowerCase().replace(/_/g, '-')
}

function isZh(lang: string): boolean {
  return lang.startsWith('zh') || lang.startsWith('cmn')
}

/** 中文口音优先级：大陆 > 新加坡 > 台湾/繁体 > 香港 */
function zhRegionScore(lang: string): number {
  if (lang === 'zh-cn' || lang === 'zh-hans' || lang === 'zh-hans-cn' || lang === 'cmn-hans-cn') return 3
  if (lang.startsWith('zh-sg')) return 2
  if (lang.startsWith('zh-hk')) return 0
  return 1
}

/**
 * 创建 TTS 实例。
 * @param synth 浏览器 speechSynthesis，null 表示环境不支持（降级由调用方处理）
 */
export function createTTS(synth: SpeechSynthesis | null): TTS {
  /**
   * 每次朗读实时挑选语音：部分浏览器首次 getVoices() 返回空，
   * 若只在初始化时缓存，会一直落到系统中文语音，字母就会读成中文发音。
   */
  function pickEnVoice(): SpeechSynthesisVoice | null {
    if (!synth) return null
    const voices = synth.getVoices().filter((v) => normalizeLang(v.lang).startsWith('en'))
    if (!voices.length) return null
    return voices.reduce((best, v) => (scoreEnVoice(v) > scoreEnVoice(best) ? v : best))
  }

  /** 英文口音优先级：美音 > 英音 > 其他英语国家 > 其它 */
  function enRegionScore(lang: string): number {
    if (lang === 'en-us') return 4
    if (lang === 'en-gb') return 3
    if (/^en-(au|ca|ie|nz)$/.test(lang)) return 2
    return 1
  }

  /**
   * 英文按「口音 > 是否自然音色 > 是否增强版」打分。
   * Safari 的语音列表顺序并不代表质量，默认第一个可能是 Fred 这类机械音，
   * 所以优先名单里的自然女声，同时给 Enhanced/Premium 额外加分。
   */
  function scoreEnVoice(voice: SpeechSynthesisVoice): number {
    let score = enRegionScore(normalizeLang(voice.lang)) * 100
    const preferred = PREFERRED_EN.findIndex((pattern) => pattern.test(voice.name))
    if (preferred >= 0) score += (PREFERRED_EN.length - preferred) * 10
    else if (NOVELTY_EN.test(voice.name)) score -= 150
    if (NEURAL.test(voice.name)) score += 80
    // 本地语音离线可用，Safari 上通常延迟也更低
    if (voice.localService) score += 5
    return score
  }

  /** 中文按「女声 > 清晰度 > 口音」打分，避免默认选中机械男声 */
  function scoreZhVoice(voice: SpeechSynthesisVoice): number {
    let score = zhRegionScore(normalizeLang(voice.lang)) * 10
    if (FEMALE_ZH.test(voice.name)) score += 100
    else if (MALE_ZH.test(voice.name)) score -= 100
    if (NEURAL.test(voice.name)) score += 5
    // 本地语音不依赖网络，离线时也能出声
    if (voice.localService) score += 1
    return score
  }

  function pickZhVoice(): SpeechSynthesisVoice | null {
    if (!synth) return null
    const voices = synth.getVoices().filter((v) => isZh(normalizeLang(v.lang)))
    if (!voices.length) return null
    return voices.reduce((best, v) => (scoreZhVoice(v) > scoreZhVoice(best) ? v : best))
  }

  if (synth) {
    // 主动调用一次触发语音列表异步加载，并在加载完成后刷新
    synth.getVoices()
    synth.addEventListener?.('voiceschanged', () => { synth.getVoices() })
  }

  /** 序列自增标记：新序列开始后，旧序列迟到的 onend 必须失效，否则会叠音 */
  let sequenceId = 0

  function speakSequence(
    parts: SpeechPart[],
    onEnd?: () => void,
    options?: SpeakOptions,
  ): boolean {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    const readable = parts.filter((p) => p.text.trim().length > 0)
    if (!readable.length) return false
    // 只有正在朗读时才取消，避免 Chrome 的 cancel+speak 竞态吞掉新语音
    if (synth.speaking || synth.pending) synth.cancel()
    const id = ++sequenceId
    const rate = options?.rate ?? 1

    function speakAt(index: number): void {
      // 序列已被新朗读取代，丢弃剩余片段
      if (id !== sequenceId) return
      if (index >= readable.length) {
        onEnd?.()
        return
      }
      const part = readable[index]
      const lang = part.lang ?? 'en'
      // 单字母补句点只用于英文，中文片段保持原样
      const text = lang === 'en' && SINGLE_LETTER.test(part.text) ? `${part.text}.` : part.text
      const utter = new SpeechSynthesisUtterance(text)
      const voice = lang === 'zh' ? pickZhVoice() : pickEnVoice()
      utter.lang = voice ? voice.lang : lang === 'zh' ? 'zh-CN' : 'en-US'
      utter.rate = (lang === 'zh' ? RATE_ZH : RATE_EN) * rate
      utter.pitch = lang === 'zh' ? PITCH_ZH : PITCH_EN
      if (voice) utter.voice = voice
      // 链式朗读：切换语音时若一次性排队，部分引擎会沿用上一段音色把中文读成英文腔
      utter.onend = () => speakAt(index + 1)
      utter.onerror = () => speakAt(index + 1)
      synth!.speak(utter)
    }

    speakAt(0)
    return true
  }

  /** 取消同时让序列号失效，旧序列迟到的 onend 不会再继续发声 */
  function cancel(): void {
    sequenceId++
    synth?.cancel()
  }

  return {
    speak: (text: string, options?: SpeakOptions) =>
      speakSequence([{ text }], undefined, options),
    speakSequence,
    cancel,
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
