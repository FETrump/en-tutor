import { describe, it, expect, vi } from 'vitest'
import { createSpeech } from '../src/composables/useSpeech'
import type { AudioLike } from '../src/composables/useSpeech'
import type { TTS } from '../src/composables/useTTS'
import type { VoiceGender } from '../src/composables/useVoiceSetting'

/** 可手动触发 ended / error 的假播放器 */
class FakeAudio implements AudioLike {
  src: string
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  paused = false
  playCount = 0

  constructor(src: string) {
    this.src = src
  }

  play(): Promise<void> {
    this.playCount++
    return Promise.resolve()
  }

  pause(): void {
    this.paused = true
  }

  finish(): void {
    this.onended?.()
  }

  fail(): void {
    this.onerror?.()
  }
}

/** 等待异步朗读链推进（playFile -> await -> 下一段） */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function fakeTTS() {
  return {
    speak: vi.fn(() => true),
    speakSequence: vi.fn(() => true),
    cancel: vi.fn(),
    isAvailable: () => true,
  } satisfies TTS
}

const MAP = {
  'en:Hi': 'voice/en-hi.mp3',
  'en:Bye': 'voice/en-bye.mp3',
  'zh:xiaoyi:你好': 'voice/zh-female.mp3',
  'zh:yunxi:你好': 'voice/zh-male.mp3',
}

function setup(overrides: {
  map?: Record<string, string>
  voice?: VoiceGender
} = {}) {
  const audios: FakeAudio[] = []
  const tts = fakeTTS()
  let voice: VoiceGender = overrides.voice ?? 'female'
  const speech = createSpeech({
    map: overrides.map ?? MAP,
    baseUrl: '/en-tutor/',
    tts,
    getVoice: () => voice,
    createAudio: (src) => {
      const audio = new FakeAudio(src)
      audios.push(audio)
      return audio
    },
  })
  return { speech, audios, tts, setVoice: (next: VoiceGender) => { voice = next } }
}

describe('useSpeech 预生成音频优先', () => {
  it('按顺序播放命中的音频，上一段结束才播下一段', async () => {
    const { speech, audios } = setup()
    expect(speech.speakSequence([{ text: 'Hi' }, { text: 'Bye' }])).toBe(true)

    expect(audios).toHaveLength(1)
    expect(audios[0].src).toBe('/en-tutor/voice/en-hi.mp3')

    audios[0].finish()
    await tick()

    expect(audios).toHaveLength(2)
    expect(audios[1].src).toBe('/en-tutor/voice/en-bye.mp3')
  })

  it('中文按当前音色查文件，男声时用云希', async () => {
    const { speech, audios } = setup({ voice: 'male' })
    speech.speakSequence([{ text: '你好', lang: 'zh' }])
    expect(audios[0].src).toBe('/en-tutor/voice/zh-male.mp3')
  })

  it('当前音色文件缺失时自动换另一音色', async () => {
    const { speech, audios } = setup({
      map: { 'zh:yunxi:你好': 'voice/zh-male.mp3' },
      voice: 'female',
    })
    speech.speakSequence([{ text: '你好', lang: 'zh' }])
    expect(audios).toHaveLength(1)
    expect(audios[0].src).toBe('/en-tutor/voice/zh-male.mp3')
  })

  it('当前音色文件加载失败时换另一音色', async () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: '你好', lang: 'zh' }])
    expect(audios[0].src).toBe('/en-tutor/voice/zh-female.mp3')

    audios[0].fail()
    await tick()

    expect(audios[1].src).toBe('/en-tutor/voice/zh-male.mp3')
  })

  it('两种中文音色都失败时回退系统 TTS', async () => {
    const { speech, audios, tts } = setup({
      map: { 'zh:xiaoyi:你好': 'voice/zh-female.mp3', 'zh:yunxi:你好': 'voice/zh-male.mp3' },
    })
    speech.speakSequence([{ text: '你好', lang: 'zh' }])

    audios[0].fail()
    await tick()
    audios[1].fail()
    await tick()

    expect(tts.speakSequence).toHaveBeenCalledWith([{ text: '你好', lang: 'zh' }])
  })

  it('某段音频缺失时把该段及后续整段交给系统 TTS', async () => {
    const { speech, audios, tts } = setup({ map: { 'en:Hi': 'voice/en-hi.mp3' } })
    const parts = [{ text: 'Hi' }, { text: '你好', lang: 'zh' as const }]
    speech.speakSequence(parts)

    audios[0].finish()
    await tick()

    expect(tts.speakSequence).toHaveBeenCalledWith([{ text: '你好', lang: 'zh' }])
  })

  it('新一次朗读会暂停当前音频并丢弃旧序列', async () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }, { text: 'Bye' }])
    const first = audios[0]

    speech.speakSequence([{ text: 'Bye' }])
    expect(first.paused).toBe(true)

    // 旧音频迟到的 ended 不能继续播下一段
    first.finish()
    await tick()
    expect(audios.map((a) => a.src)).toEqual([
      '/en-tutor/voice/en-hi.mp3',
      '/en-tutor/voice/en-bye.mp3',
    ])
  })

  it('空序列与空白片段不发声', () => {
    const { speech, audios } = setup()
    expect(speech.speakSequence([])).toBe(false)
    expect(speech.speakSequence([{ text: '   ' }])).toBe(false)
    expect(audios).toHaveLength(0)
  })

  it('speak 单段朗读走同一套音频', () => {
    const { speech, audios } = setup()
    expect(speech.speak('Hi')).toBe(true)
    expect(audios[0].src).toBe('/en-tutor/voice/en-hi.mp3')
  })

  it('cancel 停止当前音频', () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }])
    speech.cancel()
    expect(audios[0].paused).toBe(true)
  })

  it('播放被浏览器拦截时回退系统 TTS', async () => {
    const tts = fakeTTS()
    const audios: FakeAudio[] = []
    const speech = createSpeech({
      map: MAP,
      baseUrl: '/',
      tts,
      getVoice: () => 'female',
      createAudio: (src) => {
        const audio = new FakeAudio(src)
        audio.play = () => Promise.reject(new Error('NotAllowedError'))
        audios.push(audio)
        return audio
      },
    })
    speech.speakSequence([{ text: '你好', lang: 'zh' }])
    await tick()
    expect(tts.speakSequence).toHaveBeenCalledWith([{ text: '你好', lang: 'zh' }])
  })
})
