import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DigraphPick from '../src/components/DigraphPick.vue'
import type { DigraphPickQuestion } from '../src/types/content'

// 固定反转，便于断言选项确实经过 shuffle 后渲染
vi.mock('../src/utils/shuffle', () => ({
  shuffle: (items: string[]) => [...items].reverse(),
}))

const question: DigraphPickQuestion = {
  type: 'digraph-pick',
  word: 'ship',
  image: { src: '/emoji/ship.svg', alt: '轮船' },
  options: ['sh', 'ch', 'th', 'ee'],
  answer: 'sh',
}

function card(w: ReturnType<typeof mount>, text: string) {
  return w.findAll('.digraph-card').find((c) => c.text() === text)!
}

/** 拼回题面文字（含挖空处），避免模板空白节点影响断言 */
function wordText(w: ReturnType<typeof mount>) {
  return w.findAll('.word-part, .word-blank').map((part) => part.text()).join('')
}

describe('DigraphPick 字母组合题', () => {
  it('渲染图片、挖空单词和 4 个字母组合选项', () => {
    const w = mount(DigraphPick, { props: { question, disabled: false } })
    expect(w.find('.digraph-image').attributes('alt')).toBe('轮船')
    expect(wordText(w)).toBe('ip')
    expect(w.find('.word-blank').text()).toBe('')
    expect(w.findAll('.digraph-card')).toHaveLength(4)
  })

  it('选项按 shuffle 结果渲染', () => {
    const w = mount(DigraphPick, { props: { question, disabled: false } })
    expect(w.findAll('.digraph-card').map((c) => c.text())).toEqual(['ee', 'th', 'ch', 'sh'])
  })

  it('选中后只高亮并抛出 select，检查前不补全单词', async () => {
    const w = mount(DigraphPick, { props: { question, disabled: false, picked: 'sh' } })
    await card(w, 'sh').trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['sh'])
    expect(card(w, 'sh').classes()).toContain('picked')
    expect(card(w, 'sh').classes()).not.toContain('correct')
    expect(w.find('.word-blank').text()).toBe('')
  })

  it('检查错误时选中选项轻晃，不补全', () => {
    const w = mount(DigraphPick, {
      props: { question, disabled: false, picked: 'ch', status: 'wrong' },
    })
    expect(card(w, 'ch').classes()).toContain('shake')
    expect(w.find('.word-blank').text()).toBe('')
  })

  it('检查通过后选项高亮、挖空补全', () => {
    const w = mount(DigraphPick, {
      props: { question, disabled: false, picked: 'sh', status: 'correct' },
    })
    expect(card(w, 'sh').classes()).toContain('correct')
    expect(w.find('.word-blank').text()).toBe('sh')
    expect(wordText(w)).toBe('ship')
  })

  it('disabled 时不响应', async () => {
    const w = mount(DigraphPick, { props: { question, disabled: true } })
    await card(w, 'sh').trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(card(w, 'sh').classes()).not.toContain('correct')
  })
})
