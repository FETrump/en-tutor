import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SceneBackground from '../src/components/SceneBackground.vue'
import SpeakerButton from '../src/components/SpeakerButton.vue'

describe('共享视觉组件冒烟', () => {
  it('SceneBackground 渲染背景与柔光色斑', () => {
    const w = mount(SceneBackground)
    expect(w.find('.scene').exists()).toBe(true)
    expect(w.findAll('.blob').length).toBeGreaterThan(0)
  })

  it('SpeakerButton 渲染可点击喇叭按钮', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }] } })
    const btn = w.find('button')
    expect(btn.exists()).toBe(true)
    expect(btn.find('svg').exists()).toBe(true)
    await btn.trigger('click')
    // jsdom 无 speechSynthesis 时内部静默降级，不应抛错
    expect(w.find('button').attributes('aria-label')).toBe('再听一遍')
  })
})
