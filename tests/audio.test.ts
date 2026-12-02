import { describe, it, expect, vi, afterEach } from 'vitest'
import { createAudio } from '../src/composables/useAudio'

describe('useAudio', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('环境无 AudioContext 时全部方法为 no-op 且不抛错', () => {
    vi.stubGlobal('AudioContext', undefined)
    const audio = createAudio()
    expect(() => { audio.playCorrect(); audio.playWrong(); audio.playStar(1) }).not.toThrow()
  })

  it('有 AudioContext 时创建振荡器发声', () => {
    const oscillator = {
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }
    const gain = {
      connect: vi.fn(),
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }
    const ctx = {
      createOscillator: vi.fn(() => oscillator),
      createGain: vi.fn(() => gain),
      currentTime: 0,
      destination: {},
    }
    // 必须是真正的构造函数：AudioContext 以 new 方式调用
    vi.stubGlobal('AudioContext', class {
      createOscillator = ctx.createOscillator
      createGain = ctx.createGain
      currentTime = 0
      destination = ctx.destination
    })
    const audio = createAudio()
    audio.playCorrect()
    expect(oscillator.start).toHaveBeenCalled()
    expect(oscillator.stop).toHaveBeenCalled()
  })
})
