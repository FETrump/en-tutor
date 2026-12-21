import { describe, it, expect, vi } from 'vitest'
import { createSpeech, unlockSpeech } from '../src/composables/useSpeech'
import type { AudioLike } from '../src/composables/useSpeech'
import type { SpeechPart, TTS } from '../src/composables/useTTS'
import type { VoiceGender } from '../src/composables/useVoiceSetting'

/** 可手动触发 ended / error 的假播放器 */
class FakeAudio implements AudioLike {
  src: string
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  paused = false
  playCount = 0
  playbackRate = 1
  defaultPlaybackRate = 1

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
    speakSequence: vi.fn((_parts: SpeechPart[], _onEnd?: () => void) => true),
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

describe('iOS 系统语音解锁', () => {
  it('环境不支持时不报错，也不占用解锁机会', () => {
    const speak = vi.fn()
    Object.defineProperty(window, 'speechSynthesis', { value: { speak }, configurable: true })
    expect(() => unlockSpeech()).not.toThrow()
    expect(speak).not.toHaveBeenCalled()
  })

  it('首个用户手势内播一次静音占位并立即清空，后续自动朗读才不被 iOS 丢弃', () => {
    const speak = vi.fn()
    const cancel = vi.fn()
    class FakeUtterance {
      text: string
      volume = 1
      rate = 1
      constructor(text: string) { this.text = text }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    Object.defineProperty(window, 'speechSynthesis', { value: { speak, cancel }, configurable: true })

    unlockSpeech()
    unlockSpeech()

    expect(speak).toHaveBeenCalledTimes(1)
    const utter = speak.mock.calls[0][0] as FakeUtterance
    // 让孩子听不到占位音，只借这次手势完成解锁
    expect(utter.volume).toBe(0)
    // 占位不能留在队列里，否则首次朗读会被 cancel + speak 的竞态吞掉
    expect(cancel).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})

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

    expect(tts.speakSequence).toHaveBeenCalledWith(
      [{ text: '你好', lang: 'zh' }],
      expect.any(Function),
      undefined,
    )
  })

  it('某段音频缺失时把该段及后续整段交给系统 TTS', async () => {
    const { speech, audios, tts } = setup({ map: { 'en:Hi': 'voice/en-hi.mp3' } })
    const parts = [{ text: 'Hi' }, { text: '你好', lang: 'zh' as const }]
    speech.speakSequence(parts)

    audios[0].finish()
    await tick()

    expect(tts.speakSequence).toHaveBeenCalledWith(
      [{ text: '你好', lang: 'zh' }],
      expect.any(Function),
      undefined,
    )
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

  it('播放状态：开始朗读置 true，音频播完恢复 false', async () => {
    const { speech, audios } = setup()
    expect(speech.speaking.value).toBe(false)

    speech.speakSequence([{ text: 'Hi' }])
    expect(speech.speaking.value).toBe(true)

    audios[0].finish()
    await tick()
    expect(speech.speaking.value).toBe(false)
  })

  it('播放状态：多段朗读要等最后一段结束才恢复', async () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }, { text: 'Bye' }])

    audios[0].finish()
    await tick()
    expect(speech.speaking.value).toBe(true)

    audios[1].finish()
    await tick()
    expect(speech.speaking.value).toBe(false)
  })

  it('播放归属：只有发起朗读的按钮拿到来源，取消后清空', () => {
    const { speech } = setup()
    const owner = {}

    speech.speakSequence([{ text: 'Hi' }], owner)
    expect(speech.source.value).toBe(owner)

    speech.cancel()
    expect(speech.source.value).toBeNull()
  })

  it('播放归属：自动朗读没有来源，切到按钮的朗读后来源更新', () => {
    const { speech } = setup()
    speech.speakSequence([{ text: 'Hi' }])
    expect(speech.source.value).toBeNull()

    const owner = {}
    speech.speakSequence([{ text: 'Bye' }], owner)
    expect(speech.source.value).toBe(owner)
  })

  it('播放状态：cancel 立刻恢复，供按钮收起动画', () => {
    const { speech } = setup()
    speech.speakSequence([{ text: 'Hi' }])
    expect(speech.speaking.value).toBe(true)

    speech.cancel()
    expect(speech.speaking.value).toBe(false)
  })

  it('播放状态：回退系统语音时由读完回调恢复', () => {
    const { speech, tts } = setup({ map: {} })
    speech.speakSequence([{ text: 'Hi' }])
    expect(speech.speaking.value).toBe(true)

    // 系统语音没有结束事件，由门面传入回调，读完通知门面
    const onEnd = tts.speakSequence.mock.calls[0][1]
    onEnd?.()
    expect(speech.speaking.value).toBe(false)
  })

  it('播放状态：系统语音不可用时不残留播放动画', () => {
    const { speech, tts } = setup({ map: {} })
    tts.speakSequence.mockReturnValue(false)
    speech.speakSequence([{ text: 'Hi' }])
    expect(speech.speaking.value).toBe(false)
  })

  it('慢速朗读：音频按 rate 降低播放速度', () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    expect(audios[0].playbackRate).toBe(0.7)
    // 换 src 触发加载时浏览器会用 defaultPlaybackRate 重置 playbackRate，两者都要写
    expect(audios[0].defaultPlaybackRate).toBe(0.7)
  })

  it('新资源加载把 playbackRate 重置后，播放启动时再补写慢速', async () => {
    const tts = fakeTTS()
    let audio!: FakeAudio
    const speech = createSpeech({
      map: MAP,
      baseUrl: '/',
      tts,
      getVoice: () => 'female',
      createAudio: (src) => {
        audio = new FakeAudio(src)
        // 模拟 iPad Safari：加载完成后把速率打回 1
        audio.play = () => {
          audio.playbackRate = 1
          return Promise.resolve()
        }
        return audio
      },
    })
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    await tick()
    expect(audio.playbackRate).toBe(0.7)
  })

  it('慢速朗读结束后复位播放速率，避免下一次常速被拖慢', async () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    audios[0].finish()
    await tick()
    expect(audios[0].playbackRate).toBe(1)
    expect(audios[0].defaultPlaybackRate).toBe(1)
  })

  it('取消慢速朗读时也复位播放速率', () => {
    const { speech, audios } = setup()
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    speech.cancel()
    expect(audios[0].playbackRate).toBe(1)
    expect(audios[0].defaultPlaybackRate).toBe(1)
  })

  it('音频缺失回退系统语音时保留慢速选项', () => {
    const { speech, tts } = setup({ map: {} })
    speech.speakSequence([{ text: 'Hi' }], undefined, { rate: 0.7 })
    expect(tts.speakSequence).toHaveBeenCalledWith(
      [{ text: 'Hi' }],
      expect.any(Function),
      { rate: 0.7 },
    )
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
    expect(tts.speakSequence).toHaveBeenCalledWith(
      [{ text: '你好', lang: 'zh' }],
      expect.any(Function),
      undefined,
    )
  })
})
