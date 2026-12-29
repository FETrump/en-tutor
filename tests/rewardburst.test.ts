import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import RewardBurst from '../src/components/RewardBurst.vue'
import { BASE_REWARD, REWARD_POOL } from '../src/utils/celebration'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('RewardBurst 成功动画', () => {
  it('基础闪电模式渲染闪电图标与闪烁光效', () => {
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    const root = w.find('.reward-burst')
    expect(root.classes()).toContain('lightning')
    expect(root.classes()).not.toContain('big')
    expect(root.find('img').attributes('src')).toBe('/emoji/lightning.svg')
    expect(root.find('.flash-ring').exists()).toBe(true)
  })

  it('载具大动画渲染对应载具图标与速度线', () => {
    const reward = REWARD_POOL[0]
    const w = mount(RewardBurst, { props: { reward } })
    const root = w.find('.reward-burst')
    expect(root.classes()).toContain('big')
    expect(root.classes()).toContain(reward.kind)
    expect(root.find('img').attributes('src')).toBe(reward.src)
    expect(root.findAll('.speed-lines i').length).toBeGreaterThan(0)
  })

  it('根元素动画结束时通知 done，重复事件只通知一次', async () => {
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    await w.find('.reward-burst').trigger('animationend')
    await w.find('.reward-burst').trigger('animationend')
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('动画被跳过时兜底定时器仍解锁', async () => {
    vi.useFakeTimers()
    const w = mount(RewardBurst, { props: { reward: REWARD_POOL[0] } })
    vi.advanceTimersByTime(2000)
    await w.vm.$nextTick()
    expect(w.emitted('done')).toBeTruthy()
  })

  it('减少动态效果时挂载即结束', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    expect(w.emitted('done')).toBeTruthy()
  })
})
