import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import type { Ref } from 'vue'
import PhonicsBlend from '../src/components/PhonicsBlend.vue'
import { useSpeech } from '../src/composables/useSpeech'
import { PHONETIC_STORAGE_KEY, resetPhoneticSettingSingleton } from '../src/composables/usePhoneticSetting'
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

afterEach(() => {
  window.localStorage.removeItem(PHONETIC_STORAGE_KEY)
  resetPhoneticSettingSingleton()
})

describe('PhonicsBlend', () => {
  it('渲染 3 个音块和 4 张图片', () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    expect(w.findAll('.sound-chip')).toHaveLength(3)
    expect(w.findAll('.image-card')).toHaveLength(4)
  })

  it('喇叭、音块、合起来读与中文提示整合在同一工具栏', () => {
    const w = mount(PhonicsBlend, {
      props: { question, disabled: false, hint: '点音块，再合起来读', speakerParts: [{ text: 'cat' }] },
    })
    const toolbar = w.find('.blend-toolbar')
    expect(toolbar.find('.speaker-btn').exists()).toBe(true)
    expect(toolbar.findAll('.sound-chip')).toHaveLength(3)
    expect(toolbar.find('.blend-btn').exists()).toBe(true)
    expect(toolbar.find('.q-hint').text()).toBe('点音块，再合起来读')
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
    // 图标自带等宽高属性：即使外部 CSS 未生效也不会退回 300×150 的宽扁默认尺寸
    expect(icon.attributes('width')).toBeTruthy()
    expect(icon.attributes('width')).toBe(icon.attributes('height'))
    expect(icon.attributes('preserveAspectRatio')).toBe('xMidYMid meet')
  })

  it('按钮文案为「合起来读」并带完整单词', () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    expect(w.find('.blend-btn').text()).toContain('合起来读')
    expect(w.find('.blend-word').text()).toBe('cat')
  })

  it('「合起来」左侧图标与图片音标旁的喇叭是同一份图形', () => {
    // 音标默认隐藏，先打开才能取到图片卡上的喇叭图标做对比
    window.localStorage.setItem(PHONETIC_STORAGE_KEY, '1')
    resetPhoneticSettingSingleton()
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    const blendPaths = w.findAll('.blend-icon path').map((p) => p.attributes('d'))
    const phoneticPaths = w.findAll('.phonics-icon')[0].findAll('path').map((p) => p.attributes('d'))
    expect(blendPaths).toHaveLength(3)
    expect(phoneticPaths).toHaveLength(3)
    expect(blendPaths).toEqual(phoneticPaths)
  })

  it('点「合起来」朗读完整单词', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false } })
    await w.find('.blend-btn').trigger('click')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('选中图片只抛 select，检查前不判对错', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: false, picked: 'dog' } })
    await findCard(w, '狗').trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['dog'])
    expect(findCard(w, '狗').classes()).toContain('picked')
    expect(findCard(w, '狗').classes()).not.toContain('shake')
  })

  it('检查错误时选中图片轻晃', () => {
    const w = mount(PhonicsBlend, {
      props: { question, disabled: false, picked: 'dog', status: 'wrong' },
    })
    expect(findCard(w, '狗').classes()).toContain('shake')
  })

  it('检查通过时正确图片高亮', () => {
    const w = mount(PhonicsBlend, {
      props: { question, disabled: false, picked: 'cat', status: 'correct' },
    })
    expect(findCard(w, '猫').classes()).toContain('correct')
  })

  it('disabled 时不响应', async () => {
    const w = mount(PhonicsBlend, { props: { question, disabled: true } })
    await w.findAll('.sound-chip')[0].trigger('click')
    await w.find('.blend-btn').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })
})
