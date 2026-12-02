import { describe, it, expect } from 'vitest'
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

function findCard(w: ReturnType<typeof mount>, word: string) {
  return w.findAll('.image-card').find((b) => b.find('img').attributes('alt') === word)
}

describe('ImagePick 听音选图', () => {
  it('渲染 4 个图片卡片，且卡片上不显示英文单词', () => {
    const w = mount(ImagePick, { props: { question, disabled: false } })
    expect(w.findAll('.image-card')).toHaveLength(4)
    expect(w.findAll('img')).toHaveLength(4)
    // 只显示图片，避免孩子靠认字代替听音
    expect(w.text()).not.toContain('cat')
    expect(w.text()).not.toContain('dog')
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
})
