import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Ref } from 'vue'
import PhonicsBlend from '../src/components/PhonicsBlend.vue'
import { useSpeech } from '../src/composables/useSpeech'
import type { SpeechPart } from '../src/composables/useTTS'
import type { PhonicsBlendQuestion } from '../src/types/content'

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

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', async () => {
  const { ref, shallowRef } = await import('vue')
  const speaking = ref(false)
  const source = shallowRef<object | null>(null)
  const speech = {
    speak: speakSpy,
    speakSequence: (parts: SpeechPart[], from?: object) => {
      speakSpy(parts)
      speaking.value = true
      source.value = from ?? null
      return true
    },
    cancel: vi.fn(),
    isAvailable: () => true,
    speaking,
    source,
  }
  return { useSpeech: () => speech }
})

const speech = useSpeech() as unknown as { speaking: Ref<boolean>; source: Ref<object | null> }

/** 按中文释义定位可点击的图片卡片 */
function findCard(w: ReturnType<typeof mount>, alt: string) {
  return w.findAll('.image-item').find((i) => i.find('img').attributes('alt') === alt)!.find('.image-card')
}

beforeEach(() => {
  speakSpy.mockClear()
  speech.speaking.value = false
})

describe('PhonicsBlend', () => {
  it('渲染 3 个音块和 4 张图片', () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    expect(w.findAll('.sound-chip')).toHaveLength(3)
    expect(w.findAll('.image-card')).toHaveLength(4)
  })

  it('点音块朗读该音块', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    await w.findAll('.sound-chip')[1].trigger('click')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'ah' }])
  })

  it('「合起来」左侧图标使用固定尺寸 SVG，避免手机端被压扁', () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    const icon = w.find('.blend-icon')
    expect(icon.element.tagName.toLowerCase()).toBe('svg')
    expect(icon.attributes('viewBox')).toBe('0 0 24 24')
  })

  it('点「合起来」朗读完整单词', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    await w.find('.blend-btn').trigger('click')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('点错图片轻晃并抛出 select，可重试', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    await findCard(w, '狗').trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['dog'])
    expect(findCard(w, '狗').classes()).toContain('shake')
  })

  it('点对图片抛出答案给父组件裁决', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    await findCard(w, '猫').trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['cat'])
    await nextTick()
    expect(findCard(w, '猫').classes()).toContain('correct')
  })

  it('disabled 时不响应', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: true } })
    await w.findAll('.sound-chip')[0].trigger('click')
    await w.find('.blend-btn').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })
})
