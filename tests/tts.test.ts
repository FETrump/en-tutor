import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createTTS } from '../src/composables/useTTS'
import type { SpeechPart } from '../src/composables/useTTS'

function makeUtteranceClass() {
  return class {
    text: string
    lang = ''
    rate = 1
    pitch = 1
    voice: SpeechSynthesisVoice | null = null
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(text: string) { this.text = text }
  }
}

/** 可手动变更 voices 的 speechSynthesis 替身，用于模拟 Chrome 语音异步加载 */
function makeSynth(calls: string[] = [], initialVoices: SpeechSynthesisVoice[] = []) {
  let voices = initialVoices
  const listeners: Record<string, () => void> = {}
  const synth = {
    speaking: true,
    pending: false,
    cancel: vi.fn(() => { calls.push('cancel') }),
    speak: vi.fn(() => { calls.push('speak') }),
    getVoices: vi.fn(() => voices),
    addEventListener: vi.fn((event: string, cb: () => void) => { listeners[event] = cb }),
    setVoices(next: SpeechSynthesisVoice[]) {
      voices = next
      listeners.voiceschanged?.()
    },
  }
  return synth
}

const enUS = { name: 'Samantha', lang: 'en-US' } as SpeechSynthesisVoice
const enGB = { name: 'Daniel', lang: 'en-GB' } as SpeechSynthesisVoice
const zhCN = { name: 'Microsoft Huihui', lang: 'zh-CN' } as SpeechSynthesisVoice
const zhCNMale = { name: 'Microsoft Yunxi', lang: 'zh-CN' } as SpeechSynthesisVoice
const zhTW = { name: 'Microsoft HsiaoChen', lang: 'zh-TW' } as SpeechSynthesisVoice

/** 取出本次已送进 synth.speak 的 utterance（链式朗读需手动结束上一段） */
function utterances(synth: ReturnType<typeof makeSynth>) {
  return (synth.speak as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])
}

/** 模拟引擎读完第 index 段，推进朗读链 */
function finish(synth: ReturnType<typeof makeSynth>, index = 0) {
  utterances(synth)[index].onend?.()
}

function lastUtterance(synth: ReturnType<typeof makeSynth>) {
  return utterances(synth)[0]
}

describe('useTTS', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', makeUtteranceClass())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('正在朗读时先 cancel 再 speak，防止叠音', () => {
    const calls: string[] = []
    const synth = makeSynth(calls)
    createTTS(synth as unknown as SpeechSynthesis).speak('A')
    expect(calls).toEqual(['cancel', 'speak'])
  })

  it('初始化时预热语音列表并监听 voiceschanged', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis)
    expect(synth.getVoices).toHaveBeenCalled()
    expect(synth.addEventListener).toHaveBeenCalledWith('voiceschanged', expect.any(Function))
  })

  it('单字母自动加句点，避免被读成冠词 a', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis).speak('A')
    expect(lastUtterance(synth).text).toBe('A.')
  })

  it('多字母单词保持原样，只有单个字母才补句点', () => {
    const synth = makeSynth()
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    tts.speak('cat')
    expect(lastUtterance(synth).text).toBe('cat')
  })

  it('儿童友好语速与音调', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis).speak('B')
    const utter = lastUtterance(synth)
    expect(utter.rate).toBeLessThan(0.8)
    expect(utter.pitch).toBeGreaterThan(1)
  })

  it('首次语音列表为空时先按 en-US 朗读，语音加载后自动选英文语音', () => {
    const synth = makeSynth([], [])
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    tts.speak('A')
    expect(lastUtterance(synth).voice).toBeNull()
    expect(lastUtterance(synth).lang).toBe('en-US')

    synth.setVoices([zhCN, enUS])
    ;(synth.speak as ReturnType<typeof vi.fn>).mockClear()
    tts.speak('B')
    expect(lastUtterance(synth).voice).toEqual(enUS)
    expect(lastUtterance(synth).lang).toBe('en-US')
  })

  it('优先 en-US 而非其他英文口音', () => {
    const synth = makeSynth([], [enGB, enUS])
    createTTS(synth as unknown as SpeechSynthesis).speak('C')
    expect(lastUtterance(synth).voice).toEqual(enUS)
  })

  it('Safari 上优先自然女声，而不是排在前面的机械音色', () => {
    const fred = { name: 'Fred', lang: 'en-US' } as SpeechSynthesisVoice
    const alex = { name: 'Alex', lang: 'en-US' } as SpeechSynthesisVoice
    const synth = makeSynth([], [fred, alex, enUS])
    createTTS(synth as unknown as SpeechSynthesis).speak('C')
    expect(lastUtterance(synth).voice).toEqual(enUS)
  })

  it('Enhanced/Premium 音色优先于同名的普通音色', () => {
    const enhanced = { name: 'Samantha (Enhanced)', lang: 'en-US' } as SpeechSynthesisVoice
    const synth = makeSynth([], [enUS, enhanced])
    createTTS(synth as unknown as SpeechSynthesis).speak('C')
    expect(lastUtterance(synth).voice).toEqual(enhanced)
  })

  it('设备只装了趣味音色时仍然朗读，不做排除', () => {
    const fred = { name: 'Fred', lang: 'en-US' } as SpeechSynthesisVoice
    const synth = makeSynth([], [fred])
    createTTS(synth as unknown as SpeechSynthesis).speak('C')
    expect(lastUtterance(synth).voice).toEqual(fred)
  })

  it('没有英文语音时不把中文语音赋给朗读器', () => {
    const synth = makeSynth([], [zhCN])
    createTTS(synth as unknown as SpeechSynthesis).speak('D')
    expect(lastUtterance(synth).voice).toBeNull()
    expect(lastUtterance(synth).lang).toBe('en-US')
  })

  it('synth 为 null（不支持环境）时返回 false', () => {
    expect(createTTS(null).speak('C')).toBe(false)
    expect(createTTS(null).isAvailable()).toBe(false)
    expect(createTTS(null).speakSequence([{ text: 'Match the pairs' }])).toBe(false)
  })

  it('speakSequence 逐段朗读：上一段结束才发下一段，且只 cancel 一次', () => {
    const calls: string[] = []
    const synth = makeSynth(calls)
    const parts: SpeechPart[] = [
      { text: 'Match the pairs' },
      { text: '把大写和小写字母配对', lang: 'zh' },
    ]
    createTTS(synth as unknown as SpeechSynthesis).speakSequence(parts)
    expect(calls).toEqual(['cancel', 'speak'])
    expect(synth.cancel).toHaveBeenCalledTimes(1)

    finish(synth, 0)
    expect(calls).toEqual(['cancel', 'speak', 'speak'])
    expect(synth.cancel).toHaveBeenCalledTimes(1)

    const [en, zh] = utterances(synth)
    expect(en.text).toBe('Match the pairs')
    expect(en.lang).toBe('en-US')
    expect(zh.text).toBe('把大写和小写字母配对')
    expect(zh.lang).toBe('zh-CN')
  })

  it('英文片段选 en-US、中文片段选 zh-CN 语音', () => {
    const synth = makeSynth([], [enGB, enUS, zhTW, zhCN])
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: 'Listen and choose the letter' },
      { text: '听一听，选出正确的字母', lang: 'zh' },
    ])
    finish(synth, 0)
    const [en, zh] = utterances(synth)
    expect(en.voice).toEqual(enUS)
    expect(zh.voice).toEqual(zhCN)
  })

  it('中文在同一语言里优先女声，避免机械男声', () => {
    const synth = makeSynth([], [zhCNMale, zhCN])
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: '听一听，选出正确的字母', lang: 'zh' },
    ])
    expect(lastUtterance(synth).voice).toEqual(zhCN)
  })

  it('只有女声在台湾口音时才退而求其次，仍优先女声', () => {
    const synth = makeSynth([], [zhCNMale, zhTW])
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: '听一听', lang: 'zh' },
    ])
    expect(lastUtterance(synth).voice).toEqual(zhTW)
  })

  it('语音列表里的 zh_CN 下划线写法也能识别', () => {
    const underscore = { name: 'Ting-Ting', lang: 'zh_CN' } as SpeechSynthesisVoice
    const synth = makeSynth([], [underscore])
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: '听一听', lang: 'zh' },
    ])
    expect(lastUtterance(synth).voice).toEqual(underscore)
  })

  it('中文片段语速比英文更接近常速，且不套单字母句点', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: 'A' },
      { text: 'A', lang: 'zh' },
    ])
    finish(synth, 0)
    const [en, zh] = utterances(synth)
    expect(en.text).toBe('A.')
    expect(zh.text).toBe('A')
    expect(zh.rate).toBeGreaterThan(en.rate)
  })

  it('rate 选项按倍数降低英文与中文语速', () => {
    const synth = makeSynth()
    createTTS(synth as unknown as SpeechSynthesis).speakSequence(
      [{ text: 'A' }, { text: 'A', lang: 'zh' }],
      undefined,
      { rate: 0.7 },
    )
    finish(synth, 0)
    const [en, zh] = utterances(synth)
    expect(en.rate).toBeCloseTo(0.72 * 0.7)
    expect(zh.rate).toBeCloseTo(0.85 * 0.7)
  })

  it('没有中文语音时不把英文语音赋给中文片段', () => {
    const synth = makeSynth([], [enUS])
    createTTS(synth as unknown as SpeechSynthesis).speakSequence([
      { text: '把字母配对', lang: 'zh' },
    ])
    expect(lastUtterance(synth).voice).toBeNull()
    expect(lastUtterance(synth).lang).toBe('zh-CN')
  })

  it('中途开始新序列后，旧序列的 onend 不会继续朗读', () => {
    const synth = makeSynth()
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    tts.speakSequence([{ text: 'A' }, { text: 'B' }])
    const stale = utterances(synth)[0]
    tts.speakSequence([{ text: 'C' }])
    // 旧序列第一段此时才结束，必须被丢弃，否则会和新语音叠在一起
    stale.onend?.()
    expect(utterances(synth).map((u) => u.text)).toEqual(['A.', 'C.'])
  })

  it('全部读完才回调 onEnd，供播放按钮收起动画', () => {
    const synth = makeSynth()
    const onEnd = vi.fn()
    createTTS(synth as unknown as SpeechSynthesis).speakSequence(
      [{ text: 'A' }, { text: 'B' }],
      onEnd,
    )
    expect(onEnd).not.toHaveBeenCalled()

    finish(synth, 0)
    expect(onEnd).not.toHaveBeenCalled()

    finish(synth, 1)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('序列被 cancel 或取代后不回调 onEnd', () => {
    const synth = makeSynth()
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    const onEnd = vi.fn()
    tts.speakSequence([{ text: 'A' }, { text: 'B' }], onEnd)
    tts.cancel()
    finish(synth, 0)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('cancel 停止朗读并让旧序列不再继续', () => {
    const synth = makeSynth()
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    tts.speakSequence([{ text: 'A' }, { text: 'B' }])
    tts.cancel()
    finish(synth, 0)
    expect(utterances(synth).map((u) => u.text)).toEqual(['A.'])
    expect(synth.cancel).toHaveBeenCalled()
  })

  it('空序列与空白片段不发声', () => {
    const synth = makeSynth()
    const tts = createTTS(synth as unknown as SpeechSynthesis)
    expect(tts.speakSequence([])).toBe(false)
    expect(tts.speakSequence([{ text: '   ' }])).toBe(false)
    expect(synth.speak).not.toHaveBeenCalled()
  })
})
