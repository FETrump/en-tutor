/** 朗读语速：明显慢于常速，便于儿童听清并模仿 */
const RATE = 0.72
/** 音调略高，声音更明亮亲切 */
const PITCH = 1.05
/** 单个字母需加句点，否则部分引擎会把 "A" 读成冠词 /ə/ */
const SINGLE_LETTER = /^[A-Za-z]$/

export interface TTS {
  /** 朗读英文文本；先取消上一条防止叠音。返回 false 表示环境不支持 */
  speak(text: string): boolean
  isAvailable(): boolean
}

/**
 * 创建 TTS 实例。
 * @param synth 浏览器 speechSynthesis，null 表示环境不支持（降级由调用方处理）
 */
export function createTTS(synth: SpeechSynthesis | null): TTS {
  /**
   * 每次朗读实时挑选语音：部分浏览器首次 getVoices() 返回空，
   * 若只在初始化时缓存，会一直落到系统中文语音，字母就会读成中文发音。
   * 优先 en-US，其次任意英文口音；没有英文语音时返回 null（宁可用 lang 提示也不误用中文 voice）。
   */
  function pickVoice(): SpeechSynthesisVoice | null {
    if (!synth) return null
    const voices = synth.getVoices()
    return voices.find((v) => v.lang.toLowerCase() === 'en-us')
      ?? voices.find((v) => v.lang.toLowerCase().startsWith('en'))
      ?? null
  }

  if (synth) {
    // 主动调用一次触发语音列表异步加载，并在加载完成后刷新
    synth.getVoices()
    synth.addEventListener?.('voiceschanged', () => { synth.getVoices() })
  }

  function speak(text: string): boolean {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    // 只有正在朗读时才取消，避免 Chrome 的 cancel+speak 竞态吞掉新语音
    if (synth.speaking || synth.pending) synth.cancel()
    const utter = new SpeechSynthesisUtterance(SINGLE_LETTER.test(text) ? `${text}.` : text)
    const voice = pickVoice()
    utter.lang = voice ? voice.lang : 'en-US'
    utter.rate = RATE
    utter.pitch = PITCH
    if (voice) utter.voice = voice
    synth.speak(utter)
    return true
  }
  return { speak, isAvailable: () => synth !== null }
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
