import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CarCelebration from '../src/components/CarCelebration.vue'

describe('CarCelebration 小汽车庆祝动画', () => {
  it('渲染小汽车与单元通关横幅', () => {
    const w = mount(CarCelebration, { props: { tier: 1, unitTitle: '美食乐园' } })

    expect(w.find('.car').exists()).toBe(true)
    expect(w.find('.car').attributes('src')).toContain('car.svg')
    expect(w.text()).toContain('美食乐园 全部通关！')
    expect(w.classes()).toContain('tier-1')
  })

  it('等级越高，火花与彩纸特效越多', () => {
    const one = mount(CarCelebration, { props: { tier: 1 } })
    const four = mount(CarCelebration, { props: { tier: 4 } })

    expect(four.findAll('.spark').length).toBeGreaterThan(one.findAll('.spark').length)
    expect(four.findAll('.confetti-piece').length).toBeGreaterThan(one.findAll('.confetti-piece').length)
    expect(four.classes()).toContain('tier-4')
  })
})
