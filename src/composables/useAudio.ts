export interface AudioFX {
  playCorrect(): void
  playWrong(): void
  /** 结算页星星逐颗点亮音，step 从 0 起，音调递增 */
  playStar(step: number): void
}

/**
 * Web Audio 合成提示音，零音频文件。
 * AudioContext 首次发声时才创建（iOS 要求用户手势内创建，本模块均由点击触发）。
 */
export function createAudio(): AudioFX {
  let ctx: AudioContext | null = null

  function getCtx(): AudioContext | null {
    if (ctx) return ctx
    if (typeof AudioContext === 'undefined') return null
    ctx = new AudioContext()
    return ctx
  }

  /** 发一个短音：freq 起音，endFreq 滑音终点 */
  function tone(freq: number, endFreq: number, delaySec: number, durSec: number, type: OscillatorType): void {
    const c = getCtx()
    if (!c) return
    const t0 = c.currentTime + delaySec
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + durSec)
    gain.gain.setValueAtTime(0.25, t0)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + durSec)
    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + durSec + 0.02)
  }

  return {
    // 答对：上行双音，明亮欢快
    playCorrect: () => { tone(880, 880, 0, 0.1, 'sine'); tone(1320, 1320, 0.1, 0.18, 'sine') },
    // 答错：低沉短噗声，不刺耳不吓人
    playWrong: () => tone(220, 140, 0, 0.18, 'triangle'),
    playStar: (step: number) => {
      const scale = [523, 659, 784, 1046]
      const f = scale[Math.min(step, scale.length - 1)]
      tone(f, f, 0, 0.22, 'sine')
    },
  }
}

let singleton: AudioFX | null = null

/** 应用内全局音效单例 */
export function useAudio(): AudioFX {
  if (!singleton) singleton = createAudio()
  return singleton
}
