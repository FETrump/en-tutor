import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import MatchPairs from '../src/components/MatchPairs.vue'
import type { MatchPairsQuestion } from '../src/types/content'

const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn() }))
vi.mock('../src/composables/useSpeech', () => ({
  SLOW_RATE: 0.6,
  useSpeech: () => ({ speakSequence: speakSpy }),
  unlockAudio: vi.fn(),
}))

const question: MatchPairsQuestion = {
  type: 'match-pairs',
  pairs: [['A', 'a'], ['B', 'b'], ['C', 'c'], ['D', 'd']],
}

function findBtn(w: ReturnType<typeof mount>, text: string) {
  return w.findAll('button').find((b) => b.text() === text)!
}

describe('MatchPairs 大小写配对', () => {
  beforeEach(() => {
    speakSpy.mockClear()
  })

  it('点击左侧字母朗读该字母，点击右侧不朗读', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'A' }], expect.any(Object), { rate: 0.6 })
    speakSpy.mockClear()
    await findBtn(w, 'a').trigger('click')
    expect(speakSpy).not.toHaveBeenCalled()
  })

  it('渲染左右各 4 个按钮', () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    expect(w.findAll('button')).toHaveLength(8)
  })

  it('正确配对：点左再点右后两格标记为已配对', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'a').trigger('click')
    expect(findBtn(w, 'A').classes()).toContain('matched')
    expect(findBtn(w, 'a').classes()).toContain('matched')
    expect(w.emitted('wrong')).toBeUndefined()
  })

  it('错误配对 emit wrong 且不标记', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'b').trigger('click')
    expect(w.emitted('wrong')).toHaveLength(1)
    expect(findBtn(w, 'A').classes()).not.toContain('matched')
  })

  it('已配对的格子不可再点', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'a').trigger('click')
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'C').trigger('click')
    expect(w.emitted('wrong')).toBeUndefined()
  })

  it('先点右再点左也能正确配对', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'a').trigger('click')
    expect(findBtn(w, 'a').classes()).toContain('picked')
    await findBtn(w, 'A').trigger('click')
    expect(findBtn(w, 'A').classes()).toContain('matched')
    expect(findBtn(w, 'a').classes()).toContain('matched')
    expect(w.emitted('wrong')).toBeUndefined()
  })

  it('先点右再点左配对错误 emit wrong 且不标记', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'b').trigger('click')
    await findBtn(w, 'A').trigger('click')
    expect(w.emitted('wrong')).toHaveLength(1)
    expect(findBtn(w, 'A').classes()).not.toContain('matched')
    expect(findBtn(w, 'b').classes()).not.toContain('matched')
  })

  it('同一侧连点切换选中项，不误报错误', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'B').trigger('click')
    expect(w.emitted('wrong')).toBeUndefined()
    expect(findBtn(w, 'B').classes()).toContain('picked')
    expect(findBtn(w, 'A').classes()).not.toContain('picked')
    await findBtn(w, 'b').trigger('click')
    expect(findBtn(w, 'B').classes()).toContain('matched')
    expect(findBtn(w, 'b').classes()).toContain('matched')
  })

  it('4 对全部配对完成 emit complete', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    for (const [up, low] of question.pairs) {
      await findBtn(w, up).trigger('click')
      await findBtn(w, low).trigger('click')
    }
    expect(w.emitted('complete')).toHaveLength(1)
  })
})
