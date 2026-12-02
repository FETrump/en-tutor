import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SceneBackground from '../src/components/SceneBackground.vue'
import SpeakerButton from '../src/components/SpeakerButton.vue'
import StarBar from '../src/components/StarBar.vue'

describe('共享视觉组件冒烟', () => {
  it('SceneBackground 渲染天空与草地元素', () => {
    const w = mount(SceneBackground)
    expect(w.find('.scene').exists()).toBe(true)
    expect(w.find('.grass').exists()).toBe(true)
  })

  it('SpeakerButton 渲染可点击喇叭按钮', async () => {
    const w = mount(SpeakerButton, { props: { text: 'Hello' } })
    const btn = w.find('button')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    // jsdom 无 speechSynthesis 时内部静默降级，不应抛错
    expect(w.find('button').attributes('aria-label')).toBe('再听一遍')
  })

  it('StarBar 按 filled 点亮对应星星', () => {
    const w = mount(StarBar, { props: { total: 3, filled: 2 } })
    expect(w.findAll('.star')).toHaveLength(3)
    expect(w.findAll('.star.lit')).toHaveLength(2)
  })
})
