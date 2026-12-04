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

  it('选中后只加 picked 类，检查前不提前判对错', async () => {
    const w = mount(LetterPick, { props: { question, disabled: false, picked: 'A' } })
    const right = w.findAll('button').find((b) => b.text() === 'A')!
    expect(right.classes()).toContain('picked')
    expect(right.classes()).not.toContain('correct')
    expect(w.find('.check').exists()).toBe(false)
  })

  it('检查错误时选中的选项轻晃', () => {
    const w = mount(LetterPick, {
      props: { question, disabled: false, picked: 'E', status: 'wrong' },
    })
    const wrong = w.findAll('button').find((b) => b.text() === 'E')!
    expect(wrong.classes()).toContain('shake')
  })

  it('检查通过时正确选项加 correct 并显示对勾', () => {
    const w = mount(LetterPick, {
      props: { question, disabled: false, picked: 'A', status: 'correct' },
    })
    const right = w.findAll('button').find((b) => b.find('.opt-text').text() === 'A')!
    expect(right.classes()).toContain('correct')
    expect(right.find('.check').exists()).toBe(true)
  })
})
