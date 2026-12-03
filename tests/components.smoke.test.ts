import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import SceneBackground from '../src/components/SceneBackground.vue'
import SpeakerButton from '../src/components/SpeakerButton.vue'
import { useSpeech } from '../src/composables/useSpeech'

// 冒烟测试只关心渲染与点击不抛错，朗读实现由 speech.test.ts 覆盖
vi.mock('../src/composables/useSpeech', async () => {
  const { ref } = await import('vue')
  const speech = {
    speak: vi.fn(() => true),
    speakSequence: vi.fn(() => true),
    cancel: vi.fn(),
    isAvailable: () => true,
    speaking: ref(false),
    source: ref<object | null>(null),
  }
  return { useSpeech: () => speech }
})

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
    expect(w.find('button').attributes('aria-label')).toBe('再听一遍')
  })

  it('朗读期间喇叭图标加 playing 动画，结束后收起', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }] } })
    const btn = w.find('button')
    expect(btn.classes()).not.toContain('playing')

    const speech = useSpeech()
    speech.speaking.value = true
    await nextTick()
    expect(w.find('button').classes()).toContain('playing')

    speech.speaking.value = false
    await nextTick()
    expect(w.find('button').classes()).not.toContain('playing')
  })

  it('卡片音标等其他位置发起朗读时，大喇叭不跟着动', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }] } })
    const speech = useSpeech()
    speech.speaking.value = true
    // 其他组件传入自己的来源标识
    speech.source.value = {}
    await nextTick()
    expect(w.find('button').classes()).not.toContain('playing')
  })
})
