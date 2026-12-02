import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import LetterPick from '../src/components/LetterPick.vue'
import type { LetterPickQuestion } from '../src/types/content'

const question: LetterPickQuestion = {
  type: 'letter-pick',
  speak: 'A',
  options: ['A', 'E', 'M', 'S'],
  answer: 'A',
}

describe('LetterPick 听音选字母', () => {
  it('渲染 4 个选项按钮，内容为选项字母', () => {
    const w = mount(LetterPick, { props: { question, disabled: false } })
    expect(w.findAll('button')).toHaveLength(4)
    expect(w.text()).toContain('A')
    expect(w.text()).toContain('S')
  })

  it('点击选项 emit select 并带该选项值', async () => {
    const w = mount(LetterPick, { props: { question, disabled: false } })
    const btn = w.findAll('button').find((b) => b.text() === 'A')!
    await btn.trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['A'])
  })

  it('disabled 时不 emit（题目切换防连点）', async () => {
    const w = mount(LetterPick, { props: { question, disabled: true } })
    await w.findAll('button')[0].trigger('click')
    expect(w.emitted('select')).toBeUndefined()
  })

  it('点错的选项加 shake 类，正确选项不加', async () => {
    const w = mount(LetterPick, { props: { question, disabled: false } })
    const wrong = w.findAll('button').find((b) => b.text() === 'E')!
    await wrong.trigger('click')
    expect(wrong.classes()).toContain('shake')
    const right = w.findAll('button').find((b) => b.text() === 'A')!
    expect(right.classes()).not.toContain('shake')
  })

  it('点对选项立即加 correct 类，提供正向反馈', async () => {
    const w = mount(LetterPick, { props: { question, disabled: false } })
    const right = w.findAll('button').find((b) => b.text() === 'A')!
    await right.trigger('click')
    expect(right.classes()).toContain('correct')
    expect(right.classes()).not.toContain('shake')
  })
})
