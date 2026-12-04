import { describe, it, expect, vi, afterEach } from 'vitest'
import { createAudio } from '../src/composables/useAudio'

/** 记录每次发声的起始频率，用于断言琶音音高顺序 */
function makeCtx(freqs: number[]) {
  return class {
    currentTime = 0
    destination = {}
    createOscillator() {
      return {
        type: 'sine',
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        frequency: {
          setValueAtTime: vi.fn((f: number) => { freqs.push(f) }),
          exponentialRampToValueAtTime: vi.fn(),
        },
        _start: vi.fn(),
      }
    }
    createGain() {
      return {
        connect: vi.fn(),
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      }
    }
  }
}

describe('useAudio', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('环境无 AudioContext 时全部方法为 no-op 且不抛错', () => {
    vi.stubGlobal('AudioContext', undefined)
    const audio = createAudio()
    expect(() => {
      audio.playDing()
      audio.playCorrect()
      audio.playWrong()
      audio.playStar(1)
      audio.playComplete()
      audio.playFanfare()
    }).not.toThrow()
  })

  it('单题检查通过播放两声高音「钉」', () => {
    const freqs: number[] = []
    vi.stubGlobal('AudioContext', makeCtx(freqs))
    createAudio().playDing()
    expect(freqs).toHaveLength(2)
    expect(freqs[0]).toBe(1318.5)
    expect(freqs[1]).toBe(1568.0)
  })

  it('答对播放 4 个上行音符（C5–E5–G5–C6）', () => {
    const freqs: number[] = []
    vi.stubGlobal('AudioContext', makeCtx(freqs))
    createAudio().playCorrect()
    expect(freqs).toHaveLength(4)
    // 频率严格递增，形成上行琶音
    expect(freqs[1]).toBeGreaterThan(freqs[0])
    expect(freqs[2]).toBeGreaterThan(freqs[1])
    expect(freqs[3]).toBeGreaterThan(freqs[2])
  })

  it('通关播放更长的上行和弦', () => {
    const freqs: number[] = []
    vi.stubGlobal('AudioContext', makeCtx(freqs))
    createAudio().playComplete()
    expect(freqs.length).toBeGreaterThanOrEqual(5)
  })

  it('答错只播一个柔和下滑音，不刺耳', () => {
    const freqs: number[] = []
    vi.stubGlobal('AudioContext', makeCtx(freqs))
    createAudio().playWrong()
    expect(freqs).toHaveLength(1)
    expect(freqs[0]).toBeLessThan(400)
  })

  it('激励号角为上行短琶音加收尾和弦', () => {
    const freqs: number[] = []
    vi.stubGlobal('AudioContext', makeCtx(freqs))
    createAudio().playFanfare()
    // 4 个上行音 + 和弦 3 音，共 7 个
    expect(freqs).toHaveLength(7)
    expect(freqs[1]).toBeGreaterThan(freqs[0])
    expect(freqs[2]).toBeGreaterThan(freqs[1])
    expect(freqs[3]).toBeGreaterThan(freqs[2])
    // 收尾和弦三音同时起（同一频率序列末尾为递增的三音叠加）
    expect(freqs[4]).toBe(1046.5)
    expect(freqs[5]).toBe(1318.5)
    expect(freqs[6]).toBe(1568.0)
  })

  it('有 AudioContext 时振荡器正常启动与停止', () => {
    const freqs: number[] = []
    const Ctx = makeCtx(freqs)
    const started: unknown[] = []
    // 包一层捕获 start 调用
    vi.stubGlobal('AudioContext', class extends Ctx {
      createOscillator() {
        const o = super.createOscillator()
        o.start = vi.fn(() => started.push(o))
        return o
      }
    })
    createAudio().playCorrect()
    expect(started).toHaveLength(4)
  })
})
