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
    { word: 'cat', src: '/emoji/cat.svg', alt: '猫', phonetic: 'kæt' },
    { word: 'dog', src: '/emoji/dog.svg', alt: '狗', phonetic: 'dɔɡ' },
    { word: 'bird', src: '/emoji/bird.svg', alt: '鸟', phonetic: 'bɜːrd' },
    { word: 'fish', src: '/emoji/fish.svg', alt: '鱼', phonetic: 'fɪʃ' },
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

  it('disabled 时点击音标和喇叭图标都不朗读', async () => {
    const w = mount(ImagePick, { props: { question, disabled: true } })
    const item = findItem(w, '猫')!
    await item.find('.phonics-icon').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })
})
