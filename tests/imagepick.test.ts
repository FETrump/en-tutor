import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Ref } from 'vue'
import ImagePick from '../src/components/ImagePick.vue'
import { useSpeech } from '../src/composables/useSpeech'
import type { SpeechPart } from '../src/composables/useTTS'
import type { ImagePickQuestion } from '../src/types/content'
import { PHONETIC_STORAGE_KEY, resetPhoneticSettingSingleton } from '../src/composables/usePhoneticSetting'

const question: ImagePickQuestion = {
  type: 'image-pick',
  speak: 'cat',
  phonics: 'C',
  answer: 'cat',
  options: [
    { word: 'cat', src: '/emoji/cat.svg', alt: '猫', phonetic: 'kæt' },
    { word: 'dog', src: '/emoji/dog.svg', alt: '狗', phonetic: 'dɔɡ' },
    { word: 'bird', src: '/emoji/bird.svg', alt: '鸟', phonetic: 'bɜːrd' },
    { word: 'fish', src: '/emoji/fish.svg', alt: '鱼', phonetic: 'fɪʃ' },
  ],
}

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', async () => {
  const { ref, shallowRef } = await import('vue')
  // 用真实 ref 模拟播放状态，测试按钮动画的开关时机与来源归属
  const speaking = ref(false)
  // 来源必须保留对象身份，与生产实现的 shallowRef 行为一致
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

/** 按中文释义定位整张图片项（图片按钮 + 下方单词/音标） */
function findItem(w: ReturnType<typeof mount>, alt: string) {
  return w.findAll('.image-item').find((item) => item.find('img').attributes('alt') === alt)
}

/** 按中文释义定位可点击的图片卡片 */
function findCard(w: ReturnType<typeof mount>, alt: string) {
  return findItem(w, alt)!.find('.image-card')
}

beforeEach(() => {
  speakSpy.mockClear()
  speech.speaking.value = false
  speech.source.value = null
  // 音标默认隐藏，本组用例验证音标与喇叭交互，先显式打开
  window.localStorage.setItem(PHONETIC_STORAGE_KEY, '1')
  resetPhoneticSettingSingleton()
})

afterEach(() => {
  window.localStorage.removeItem(PHONETIC_STORAGE_KEY)
  resetPhoneticSettingSingleton()
})

describe('ImagePick 听音选图', () => {
  it('渲染 4 个图片卡片，每张图下方显示单词与完整音标', () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    expect(w.findAll('.image-card')).toHaveLength(4)
    expect(w.findAll('img')).toHaveLength(4)
    expect(w.findAll('.card-word').map((e) => e.text()).sort()).toEqual(['bird', 'cat', 'dog', 'fish'].sort())
    // 显示带斜杠的完整国际音标，而不是单个首字母
    expect(w.findAll('.card-phonetic').map((e) => e.text()).sort()).toEqual(
      ['/bɜːrd/', '/dɔɡ/', '/fɪʃ/', '/kæt/'].sort(),
    )
    expect(w.findAll('.phonics-icon')).toHaveLength(4)
  })

  it('图片、单词、音标+喇叭按垂直顺序排列，单词位于图片卡片外', () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const item = findItem(w, '猫')!
    // 图片项下依次是图片按钮和文字区，单词不再挤在图片卡片内部
    expect(Array.from(item.element.children).map((el) => el.className)).toEqual([
      'image-card',
      'card-label',
    ])
    expect(item.find('.image-card .card-word').exists()).toBe(false)
    // 文字区内部再垂直排列：先单词，后音标+喇叭
    const label = item.element.querySelector('.card-label')!
    expect(Array.from(label.children).map((el) => el.className)).toEqual([
      'card-word',
      'card-phonics',
    ])
    expect(item.find('.card-phonics .card-phonetic').text()).toBe('/kæt/')
  })

  it('图片 alt 使用中文释义便于无障碍朗读', () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const alts = w.findAll('img').map((i) => i.attributes('alt'))
    expect(alts.sort()).toEqual(['猫', '狗', '鸟', '鱼'].sort())
  })

  it('点击图片 emit select 并带对应 word', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    await findCard(w, '猫')!.trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['cat'])
  })

  it('disabled 时不 emit（题目切换防连点）', async () => {
    const w = mount(ImagePick, { props: { question, disabled: true } })
    await w.findAll('.image-card')[0].trigger('click')
    expect(w.emitted('select')).toBeUndefined()
  })

  it('选中图片后只加 picked 类，检查前不提前判对错', () => {
    const w = mount(ImagePick, { props: { question, disabled: false, picked: 'cat' } })
    expect(findCard(w, '猫')!.classes()).toContain('picked')
    expect(findCard(w, '猫')!.classes()).not.toContain('correct')
  })

  it('检查错误时选中的图片轻晃', () => {
    const w = mount(ImagePick, {
      props: { question, disabled: false, picked: 'dog', status: 'wrong' },
    })
    expect(findCard(w, '狗')!.classes()).toContain('shake')
    expect(findCard(w, '猫')!.classes()).not.toContain('shake')
  })

  it('检查通过时正确图片加 correct 并显示对勾', () => {
    const w = mount(ImagePick, {
      props: { question, disabled: false, picked: 'cat', status: 'correct' },
    })
    expect(findCard(w, '猫')!.classes()).toContain('correct')
    expect(findCard(w, '猫')!.find('.image-check').exists()).toBe(true)
  })

  it('点击音标只朗读该单词，不触发 select', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const item = findItem(w, '猫')!
    await item.find('.card-phonics').trigger('click')
    // 图片区域的 select 不应被音标点击触发
    expect(w.emitted('select')).toBeUndefined()
    // 音标朗读该单词（完整单词，而非首字母）
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('点击音标旁的喇叭图标也能朗读该单词', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const item = findItem(w, '猫')!
    await item.find('.phonics-icon').trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('其他位置发起朗读时不跟着加动画', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    // 例如上方大喇叭发起朗读：这张卡片没有点过，不能跟着动
    speech.speaking.value = true
    speech.source.value = {}
    await nextTick()
    expect(w.find('.card-phonics').classes()).not.toContain('playing')
  })

  it('正在朗读的单词喇叭图标加 playing 动画，读完自动收起', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const item = findItem(w, '猫')!
    await item.find('.card-phonics').trigger('click')

    expect(item.find('.card-phonics').classes()).toContain('playing')
    // 只有被点击的单词在播放，其他卡片不跟着动
    expect(findItem(w, '狗')!.find('.card-phonics').classes()).not.toContain('playing')

    speech.speaking.value = false
    await nextTick()
    expect(item.find('.card-phonics').classes()).not.toContain('playing')
  })

  it('disabled 时点击音标和喇叭图标都不朗读', async () => {
    const w = mount(ImagePick, { props: { question, disabled: true } })
    const item = findItem(w, '猫')!
    await item.find('.phonics-icon').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })
})
