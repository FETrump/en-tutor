export interface AudioFX {
  /** 单题检查通过：类似多邻国的清脆「钉」一声 */
  playDing(): void
  playCorrect(): void
  playWrong(): void
  /** 通关：比单题更长更完整的上行和弦 */
  playComplete(): void
  /** 结算页星星逐颗点亮音，step 从 0 起，音调递增 */
  playStar(step: number): void
  /** 结算页激励号角：上行短琶音 + 收尾和弦，庆祝感强于通关和弦 */
  playFanfare(): void
}

/** 音名频率，统一用五声音阶内的明亮音，避免不协和 */
const C5 = 523.25
const E5 = 659.25
const G5 = 783.99
const C6 = 1046.5
const E6 = 1318.5
const G6 = 1568.0

/**
 * Web Audio 合成提示音，零音频文件。
 * AudioContext 首次发声时才创建（iOS 要求用户手势内创建，本模块均由点击触发）。
 */
export function createAudio(): AudioFX {
  let ctx: AudioContext | null = null

  /** 兼容旧版 iOS Safari：只有 webkitAudioContext 时也能发声 */
  function getAudioCtor(): typeof AudioContext | null {
    if (typeof AudioContext !== 'undefined') return AudioContext
    if (typeof window !== 'undefined') {
      const legacy = (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
      if (legacy) return legacy
    }
    return null
  }

  function getCtx(): AudioContext | null {
    if (ctx) {
      // 页面切后台后 AudioContext 可能被挂起，恢复后才能继续发声
      if (ctx.state === 'suspended') void ctx.resume()
      return ctx
    }
    const Ctor = getAudioCtor()
    if (!Ctor) return null
    ctx = new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  }

  /** 发一个短音：freq 起音，endFreq 滑音终点，peak 为峰值音量 */
  function tone(
    freq: number,
    endFreq: number,
    delaySec: number,
    durSec: number,
    type: OscillatorType,
    peak = 0.2,
  ): void {
    const c = getCtx()
    if (!c) return
    const t0 = c.currentTime + delaySec
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + durSec)
    gain.gain.setValueAtTime(peak, t0)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + durSec)
    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + durSec + 0.02)
  }

  return {
    // 单题检查通过：两个高音短促衔接，模拟多邻国的「钉」声
    playDing: () => {
      tone(E6, E6, 0, 0.12, 'sine', 0.26)
      tone(G6, G6, 0.09, 0.24, 'sine', 0.22)
    },
    // 答对：C5–E5–G5–C6 上行琶音，明亮但不吵
    playCorrect: () => {
      [C5, E5, G5, C6].forEach((f, i) => tone(f, f, i * 0.08, 0.18, 'sine', 0.18))
    },
    // 答错：柔和下滑，不刺耳不吓人
    playWrong: () => tone(300, 180, 0, 0.16, 'sine', 0.16),
    // 通关：更长琶音 + 收尾和弦，强化完成感
    playComplete: () => {
      [C5, E5, G5, C6, E6].forEach((f, i) => tone(f, f, i * 0.09, 0.22, 'sine', 0.16))
      tone(C6, C6, 0.46, 0.5, 'sine', 0.12)
    },
    playStar: (step: number) => {
      const scale = [C5, E5, G5, C6]
      const f = scale[Math.min(step, scale.length - 1)]
      tone(f, f, 0, 0.22, 'sine', 0.18)
    },
    // 激励号角：高音区快速上行 + 三音和弦收尾，明亮有庆祝感但不吵
    playFanfare: () => {
      ;[G5, C6, E6, G6].forEach((f, i) => tone(f, f, i * 0.07, 0.16, 'sine', 0.16))
      tone(C6, C6, 0.34, 0.6, 'sine', 0.12)
      tone(E6, E6, 0.34, 0.6, 'sine', 0.12)
      tone(G6, G6, 0.34, 0.6, 'sine', 0.1)
    },
  }
}

let singleton: AudioFX | null = null

/** 应用内全局音效单例 */
export function useAudio(): AudioFX {
  if (!singleton) singleton = createAudio()
  return singleton
}
