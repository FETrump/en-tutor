import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import ResultView from '../src/views/ResultView.vue'
import { useProgress } from '../src/composables/useProgress'

const speechSpies = vi.hoisted(() => ({
  speak: vi.fn(),
  speakSequence: vi.fn(),
  cancel: vi.fn(),
  isAvailable: () => true,
}))
vi.mock('../src/composables/useSpeech', () => ({
  useSpeech: () => speechSpies,
  unlockAudio: vi.fn(),
}))

const audioSpies = vi.hoisted(() => ({
  playDing: vi.fn(),
  playCorrect: vi.fn(),
  playWrong: vi.fn(),
  playComplete: vi.fn(),
  playStar: vi.fn(),
  playFanfare: vi.fn(),
}))
vi.mock('../src/composables/useAudio', () => ({ useAudio: () => audioSpies }))

const Blank = { template: '<div />' }
const progress = useProgress()

async function mountResult(levelId: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/result/:id', component: ResultView },
      { path: '/level/:id', component: Blank },
      { path: '/', component: Blank },
    ],
  })
  await router.push(`/result/${levelId}`)
  await router.isReady()
  return mount(ResultView, { global: { plugins: [router] } })
}

describe('结算页小汽车庆祝动画', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
    progress.resetAll()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('整个单元全部通关后播放小汽车动画，并自动收起', async () => {
    progress.setLevelCompleted('u5al1', 3)
    progress.setLevelCompleted('u5al2', 3)
    const w = await mountResult('u5al2')
    await flushPromises()

    expect(w.find('.car-celebration').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(2200)
    await flushPromises()
    expect(w.find('.car-celebration').exists()).toBe(true)
    expect(w.find('.car').exists()).toBe(true)

    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(w.find('.car-celebration').exists()).toBe(false)
  })

  it('用卡通人物激励图标替代三颗星，并带动画容器', async () => {
    const w = await mountResult('u1l1')
    await flushPromises()

    expect(w.find('.big-stars').exists()).toBe(false)
    const cheer = w.find('.cheer-icon')
    expect(cheer.exists()).toBe(true)
    expect(cheer.attributes('src')).toBe('/emoji/thumb.svg')
    expect(cheer.attributes('alt')).toBe('')
    expect(w.find('.cheer-wrap').exists()).toBe(true)
    expect(w.find('.cheer-glow').exists()).toBe(true)
  })

  it('不同关卡轮换不同的激励图标', async () => {
    const first = await mountResult('u1l1')
    await flushPromises()
    const second = await mountResult('u1l2')
    await flushPromises()

    expect(first.find('.cheer-icon').attributes('src')).toBe('/emoji/thumb.svg')
    expect(second.find('.cheer-icon').attributes('src')).toBe('/emoji/happy.svg')
    expect(first.find('.cheer-wrap').classes()).toContain('cheer-0')
    expect(second.find('.cheer-wrap').classes()).toContain('cheer-1')
  })

  it('最后一关结算后点击下一关回到第一关继续复习', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/result/:id', component: ResultView },
        { path: '/level/:id', component: Blank },
        { path: '/', component: Blank },
      ],
    })
    await router.push('/result/u8l5')
    await router.isReady()
    const w = mount(ResultView, { global: { plugins: [router] } })
    await flushPromises()

    const next = w.find('.next-btn')
    expect(next.exists()).toBe(true)
    await next.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/level/u1l1')
  })

  it('单元还有关卡未通关时不播放', async () => {
    progress.setLevelCompleted('u5al1', 3)
    const w = await mountResult('u5al2')
    await flushPromises()

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()
    expect(w.find('.car-celebration').exists()).toBe(false)
  })
})
