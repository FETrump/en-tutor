import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import SettingsView from '../src/views/SettingsView.vue'
import { VOICE_STORAGE_KEY, resetVoiceSettingSingleton } from '../src/composables/useVoiceSetting'

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', () => ({
  useSpeech: () => ({
    speak: speakSpy,
    speakSequence: speakSpy,
    cancel: vi.fn(),
    isAvailable: () => true,
  }),
}))

async function mountSettings() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/settings', component: SettingsView },
    ],
  })
  await router.push('/settings')
  await router.isReady()
  const w = mount(SettingsView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

describe('设置页朗读音色', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetVoiceSettingSingleton()
    speakSpy.mockClear()
  })

  it('渲染女声与男声两个选项，默认选中女声', async () => {
    const w = await mountSettings()
    const buttons = w.findAll('.voice-btn')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].text()).toContain('女声')
    expect(buttons[1].text()).toContain('男声')
    expect(buttons[0].classes()).toContain('active')
    expect(buttons[0].attributes('aria-pressed')).toBe('true')
    expect(buttons[1].attributes('aria-pressed')).toBe('false')
  })

  it('点男声后切换选中、落盘并立即试听', async () => {
    const w = await mountSettings()
    const buttons = w.findAll('.voice-btn')

    await buttons[1].trigger('click')

    expect(window.localStorage.getItem(VOICE_STORAGE_KEY)).toBe('male')
    expect(w.findAll('.voice-btn')[1].classes()).toContain('active')
    expect(w.findAll('.voice-btn')[1].attributes('aria-pressed')).toBe('true')
    expect(w.findAll('.voice-btn')[0].classes()).not.toContain('active')
    expect(w.find('.voice-btn.active .voice-check').exists()).toBe(true)
    expect(speakSpy).toHaveBeenCalledWith([
      { text: '听一听，选出正确的字母', lang: 'zh' },
    ])
  })

  it('切回女声同样落盘生效', async () => {
    const w = await mountSettings()
    await w.findAll('.voice-btn')[1].trigger('click')
    await w.findAll('.voice-btn')[0].trigger('click')
    expect(window.localStorage.getItem(VOICE_STORAGE_KEY)).toBe('female')
    expect(w.findAll('.voice-btn')[0].classes()).toContain('active')
  })
})
