import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import phonemes from '../src/content/phonemes.json'
import type { PhonemeGroup } from '../src/types/content'

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))

// 只验证页面渲染与点击朗读，真实播放链路由 speech.test.ts 覆盖
vi.mock('../src/composables/useSpeech', async () => {
  const { ref } = await import('vue')
  return {
    useSpeech: () => ({
      speak: speakSpy,
      speakSequence: speakSpy,
      cancel: vi.fn(),
      isAvailable: () => true,
      speaking: ref(false),
      source: ref<object | null>(null),
    }),
  }
})

const { default: PhonicsView } = await import('../src/views/PhonicsView.vue')
const groups = phonemes.groups as PhonemeGroup[]

describe('音标乐园页', () => {
  beforeEach(() => {
    speakSpy.mockClear()
  })

  it('按元音/辅音分组渲染 48 张音标卡，并显示成对的中英文引导语', () => {
    const w = mount(PhonicsView)

    expect(w.findAll('.sound-card')).toHaveLength(48)
    expect(w.findAll('.sound-group')).toHaveLength(8)
    expect(w.findAll('.group-title').map((g) => g.text())).toContain('单元音')
    expect(w.find('.hint-en').text()).toBe('Listen and say the sound')
    expect(w.find('.hint-zh').text()).toBe('点一点，听一听，跟着读出这个音')
  })

  it('卡片只显示音标符号与发音提示，不出现单词', () => {
    const w = mount(PhonicsView)
    const first = w.find('.sound-card')

    expect(first.find('.sound-ipa').text()).toBe('/iː/')
    expect(first.find('.sound-tip').text().length).toBeGreaterThan(0)
    expect(first.find('.sound-word').exists()).toBe(false)
    expect(first.text()).not.toContain('see')
    expect(first.attributes('aria-label')).toBe('朗读音标 iː')
  })

  it('点击音标卡朗读音标本身，而不是单词', async () => {
    const w = mount(PhonicsView)
    const second = w.findAll('.sound-card')[1]
    await second.trigger('click')

    expect(speakSpy).toHaveBeenCalledTimes(1)
    expect(speakSpy).toHaveBeenCalledWith([{ text: groups[0].symbols[1].say }], expect.any(Object))
  })
})
