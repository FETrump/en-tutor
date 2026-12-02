import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ImagePick from '../src/components/ImagePick.vue'
import type { ImagePickQuestion } from '../src/types/content'

const question: ImagePickQuestion = {
  type: 'image-pick',
  speak: 'cat',
  phonics: 'C',
  answer: 'cat',
  options: [
    { word: 'cat', src: '/emoji/cat.svg', alt: '猫' },
    { word: 'dog', src: '/emoji/dog.svg', alt: '狗' },
    { word: 'bird', src: '/emoji/bird.svg', alt: '鸟' },
    { word: 'fish', src: '/emoji/fish.svg', alt: '鱼' },
  ],
}

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', () => ({
  useSpeech: () => ({
    speak: speakSpy,
    speakSequence: speakSpy,
    cancel: vi.fn(),
    isAvailable: () => true,
  }),
}))

function findCard(w: ReturnType<typeof mount>, word: string) {
  return w.findAll('.image-card').find((b) => b.find('img').attributes('alt') === word)
}

beforeEach(() => {
  speakSpy.mockClear()
})

describe('ImagePick 听音选图', () => {
  it('渲染 4 个图片卡片，每张图下方显示单词与音标', () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    expect(w.findAll('.image-card')).toHaveLength(4)
    expect(w.findAll('img')).toHaveLength(4)
    expect(w.findAll('.card-word').map((e) => e.text()).sort()).toEqual(['bird', 'cat', 'dog', 'fish'].sort())
    // 音标区域只保留喇叭图标，不再显示字母
    expect(w.findAll('.card-phonics').map((e) => e.text().trim())).toEqual(['', '', '', ''])
    expect(w.findAll('.phonics-icon')).toHaveLength(4)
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

  it('点错的图加 shake 类，正确图片不加', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const wrong = findCard(w, '狗')!
    await wrong.trigger('click')
    expect(wrong.classes()).toContain('shake')
    expect(findCard(w, '猫')!.classes()).not.toContain('shake')
  })

  it('点对图片立即加 correct 类，提供正向反馈', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const right = findCard(w, '猫')!
    await right.trigger('click')
    expect(right.classes()).toContain('correct')
  })

  it('点击音标只朗读该单词，不触发 select', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const card = findCard(w, '猫')!
    await card.find('.card-phonics').trigger('click')
    // 图片区域的 select 不应被音标点击触发
    expect(w.emitted('select')).toBeUndefined()
    // 音标朗读该单词（完整单词，而非首字母）
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('点击音标旁的喇叭图标也能朗读该单词', async () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    const card = findCard(w, '猫')!
    await card.find('.phonics-icon').trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('disabled 时点击音标和喇叭图标都不朗读', async () => {
    const w = mount(ImagePick, { props: { question, disabled: true } })
    const card = findCard(w, '猫')!
    await card.find('.phonics-icon').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })
})
