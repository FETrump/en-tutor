import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MatchPairs from '../src/components/MatchPairs.vue'
import type { MatchPairsQuestion } from '../src/types/content'

const question: MatchPairsQuestion = {
  type: 'match-pairs',
  pairs: [['A', 'a'], ['B', 'b'], ['C', 'c'], ['D', 'd']],
}

function findBtn(w: ReturnType<typeof mount>, text: string) {
  return w.findAll('button').find((b) => b.text() === text)!
}

describe('MatchPairs 大小写配对', () => {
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

  it('4 对全部配对完成 emit complete', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    for (const [up, low] of question.pairs) {
      await findBtn(w, up).trigger('click')
      await findBtn(w, low).trigger('click')
    }
    expect(w.emitted('complete')).toHaveLength(1)
  })
})
