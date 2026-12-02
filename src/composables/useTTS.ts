/** 朗读语速：略慢于常速，便于儿童听清 */
const RATE = 0.85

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
  function speak(text: string): boolean {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'en-US'
    utter.rate = RATE
    // 优先选英文语音，否则交给系统默认（en-US 文本仍能朗读）
    const enVoice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('en'))
    if (enVoice) utter.voice = enVoice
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
