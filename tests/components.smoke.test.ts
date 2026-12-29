import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import SceneBackground from '../src/components/SceneBackground.vue'
import SpeakerButton from '../src/components/SpeakerButton.vue'
import PhonicsBlend from '../src/components/PhonicsBlend.vue'
import SentenceBuild from '../src/components/SentenceBuild.vue'
import DigraphPick from '../src/components/DigraphPick.vue'
import { useSpeech } from '../src/composables/useSpeech'
import type { PhonicsBlendQuestion, SentenceBuildQuestion, DigraphPickQuestion } from '../src/types/content'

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
  return { useSpeech: () => speech, SLOW_RATE: 0.6 }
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

  it('SpeakerButton 慢速变体：乌龟图标、慢速标注与 0.6 倍速调用', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }], slow: true } })
    const btn = w.find('.speaker-btn')
    expect(btn.classes()).toContain('slow')
    expect(btn.attributes('aria-label')).toBe('慢速再听一遍')
    expect(btn.find('svg').classes()).toContain('slow-icon')
    await btn.trigger('click')
    expect(useSpeech().speakSequence).toHaveBeenLastCalledWith(
      [{ text: 'Hello' }],
      expect.any(Object),
      { rate: 0.6 },
    )
  })

  it('SpeakerButton 常速变体保持两参数调用', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Bye' }] } })
    await w.find('.speaker-btn').trigger('click')
    expect(useSpeech().speakSequence).toHaveBeenLastCalledWith(
      [{ text: 'Bye' }],
      expect.any(Object),
    )
  })

  it('自动慢速朗读期间黄色按钮加 playing 动画，结束后收起', async () => {
    const w = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }], slow: true } })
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

  it('自动朗读默认慢速，只点亮黄色慢速按钮，常速按钮保持静止', async () => {
    const normal = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }] } })
    const slow = mount(SpeakerButton, { props: { parts: [{ text: 'Hello' }], slow: true } })
    const speech = useSpeech()
    speech.speaking.value = true
    speech.source.value = null
    await nextTick()
    expect(normal.find('.speaker-btn').classes()).not.toContain('playing')
    expect(slow.find('.speaker-btn').classes()).toContain('playing')
    speech.speaking.value = false
    await nextTick()
  })

  it('PhonicsBlend 渲染音块与图片选项', () => {
    const question: PhonicsBlendQuestion = {
      type: 'phonics-blend',
      speak: 'cat',
      sounds: [
        { ipa: 'k', say: 'kuh' },
        { ipa: 'æ', say: 'ah' },
        { ipa: 't', say: 'tuh' },
      ],
      answer: 'cat',
      options: [
        { word: 'cat', src: '/emoji/cat.svg', alt: '猫', phonetic: 'kæt' },
        { word: 'dog', src: '/emoji/dog.svg', alt: '狗', phonetic: 'dɔɡ' },
        { word: 'pig', src: '/emoji/pig.svg', alt: '猪', phonetic: 'pɪɡ' },
        { word: 'bird', src: '/emoji/bird.svg', alt: '鸟', phonetic: 'bɜːrd' },
      ],
    }
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    expect(w.findAll('.sound-chip')).toHaveLength(3)
    expect(w.findAll('.image-card')).toHaveLength(4)
  })

  it('SentenceBuild 渲染空槽与词块', () => {
    const question: SentenceBuildQuestion = {
      type: 'sentence-build',
      speak: 'It is a cat.',
      words: ['It', 'is', 'a', 'cat.'],
      image: { src: '/emoji/cat.svg', alt: '猫' },
    }
    const w = mount(SentenceBuild, { props: { question, disabled: false } })
    expect(w.findAll('.slot')).toHaveLength(4)
    expect(w.findAll('.word-chip')).toHaveLength(4)
  })

  it('DigraphPick 渲染图片、挖空单词与选项', () => {
    const question: DigraphPickQuestion = {
      type: 'digraph-pick',
      word: 'ship',
      image: { src: '/emoji/ship.svg', alt: '轮船' },
      options: ['sh', 'ch', 'th', 'ee'],
      answer: 'sh',
    }
    const w = mount(DigraphPick, { props: { question, disabled: false } })
    expect(w.findAll('.digraph-card')).toHaveLength(4)
    expect(w.find('.word-blank').exists()).toBe(true)
    expect(w.find('.digraph-image').attributes('alt')).toBe('轮船')
  })
})
