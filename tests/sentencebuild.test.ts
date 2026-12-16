import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Ref } from 'vue'
import SentenceBuild from '../src/components/SentenceBuild.vue'
import { useSpeech } from '../src/composables/useSpeech'
import type { SpeechPart } from '../src/composables/useTTS'
import type { SentenceBuildQuestion } from '../src/types/content'

const question: SentenceBuildQuestion = {
  type: 'sentence-build',
  speak: 'It is a cat.',
  words: ['It', 'is', 'a', 'cat.'],
  image: { src: '/emoji/cat.svg', alt: '猫' },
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

/** 按文本定位词块 */
function chip(w: ReturnType<typeof mount>, text: string) {
  return w.findAll('.word-chip').find((c) => c.text() === text)!
}

beforeEach(() => {
  speakSpy.mockClear()
  speech.speaking.value = false
})

describe('SentenceBuild', () => {
  it('显示 4 个空槽、4 个词块和语义图', () => {
    const w = mount(SentenceBuild, { props: { question, disabled: false } })
    expect(w.findAll('.slot')).toHaveLength(4)
    expect(w.findAll('.word-chip')).toHaveLength(4)
    expect(w.find('.sentence-image').attributes('alt')).toBe('猫')
  })

  it('点任意词块都能放入槽位，不即时判错', async () => {
    const w = mount(SentenceBuild, { props: { question, disabled: false } })
    const wrongOrder = w.findAll('.word-chip').find((c) => c.text() === 'is')!
    await wrongOrder.trigger('click')
    await nextTick()
    expect(w.findAll('.slot.filled')).toHaveLength(1)
    expect(w.findAll('.slot')[0].text()).toBe('is')
    expect(w.emitted('change')).toHaveLength(1)
    expect(w.emitted('change')![0]).toEqual([['is']])
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'is' }])
  })

  it('点已填的槽位可把词退回词块区', async () => {
    const w = mount(SentenceBuild, { props: { question, disabled: false } })
    await chip(w, 'It').trigger('click')
    await chip(w, 'is').trigger('click')
    await nextTick()
    await w.findAll('.slot.filled')[0].trigger('click')
    await nextTick()
    expect(w.findAll('.slot.filled')).toHaveLength(1)
    expect(w.findAll('.slot')[0].text()).toBe('is')
    expect(w.emitted('change')!.at(-1)).toEqual([['is']])
    expect(chip(w, 'It').classes()).not.toContain('used')
  })

  it('全部词块排好后 change 抛出完整词序', async () => {
    const w = mount(SentenceBuild, { props: { question, disabled: false } })
    for (const word of ['is', 'It', 'a', 'cat.']) {
      await chip(w, word).trigger('click')
      await nextTick()
    }
    expect(w.emitted('change')!.at(-1)).toEqual([['is', 'It', 'a', 'cat.']])
  })

  it('检查答错（status=wrong）时槽位行晃动', () => {
    const w = mount(SentenceBuild, { props: { question, disabled: false, status: 'wrong' } })
    expect(w.find('.slot-row').classes()).toContain('shake')
  })

  it('disabled 时不响应', async () => {
    const w = mount(SentenceBuild, { props: { question, disabled: true } })
    await chip(w, 'It').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
    expect(w.emitted('change')).toBeUndefined()
  })
})
