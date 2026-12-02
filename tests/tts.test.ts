import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createTTS } from '../src/composables/useTTS'

function makeUtteranceClass() {
  return class {
    text: string
    lang = ''
    rate = 1
    voice: unknown = null
    constructor(text: string) { this.text = text }
  }
}

function makeSynth(calls: string[] = []) {
  return {
    cancel: vi.fn(() => { calls.push('cancel') }),
    speak: vi.fn(() => { calls.push('speak') }),
    getVoices: vi.fn(() => [{ name: 'Samantha', lang: 'en-US' }, { name: '小明', lang: 'zh-CN' }]),
  } as unknown as SpeechSynthesis
}

describe('useTTS', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', makeUtteranceClass())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('合成前先 cancel 防止叠音（调用顺序 cancel → speak）', () => {
    const calls: string[] = []
    const synth = makeSynth(calls)
    const tts = createTTS(synth)
    expect(tts.speak('A')).toBe(true)
    expect(calls).toEqual(['cancel', 'speak'])
  })

  it('朗读英文文本，选择 en 开头语音并放慢语速', () => {
    const synth = makeSynth()
    createTTS(synth).speak('A')
    const utter = (synth.speak as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(utter.text).toBe('A')
    expect(utter.lang).toBe('en-US')
    expect(utter.rate).toBeLessThan(1)
    expect(utter.voice.name).toBe('Samantha')
  })

  it('无英文语音时仍朗读（用系统默认），不抛错', () => {
    const synth = { ...makeSynth(), getVoices: () => [{ name: '小明', lang: 'zh-CN' }] } as unknown as SpeechSynthesis
    expect(createTTS(synth).speak('B')).toBe(true)
  })

  it('synth 为 null（不支持环境）时返回 false', () => {
    expect(createTTS(null).speak('C')).toBe(false)
    expect(createTTS(null).isAvailable()).toBe(false)
  })
})
