import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import LevelView from '../src/views/LevelView.vue'
import content from '../src/content/units.json'
import { STORAGE_KEY } from '../src/composables/useProgress'

vi.mock('../src/composables/useTTS', () => ({
  useTTS: () => ({ speak: vi.fn(() => true), isAvailable: () => true }),
}))
vi.mock('../src/composables/useAudio', () => ({
  useAudio: () => ({ playCorrect: vi.fn(), playWrong: vi.fn(), playStar: vi.fn() }),
}))

async function mountLevel(levelId: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/level/:id', component: LevelView },
      { path: '/result/:id', component: { template: '<div />' } },
      { path: '/', component: { template: '<div />' } },
    ],
  })
  router.push(`/level/${levelId}`)
  await router.isReady()
  return mount(LevelView, { global: { plugins: [router] } })
}

describe('LevelView 答题流程', () => {
  beforeEach(() => localStorage.clear())

  it('渲染第一题的 4 个字母选项与进度条', async () => {
    const w = await mountLevel('u1l1')
    expect(w.findAll('.option-card')).toHaveLength(4)
    expect(w.find('.starbar').exists()).toBe(true)
  })

  it('答对全部题目后记录 3 星', async () => {
    const w = await mountLevel('u1l1')
    const level = content.units[0].levels[0]
    for (const q of level.questions) {
      if (q.type !== 'letter-pick') continue
      const btn = w.findAll('.option-card').find((b) => b.text() === q.answer)!
      await btn.trigger('click')
      await flushPromises()
      await new Promise((r) => setTimeout(r, 700))
      await flushPromises()
    }
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(saved['u1l1']).toBe(3)
  })

  it('答错不写进度也不推进，可重试', async () => {
    const w = await mountLevel('u1l1')
    // 第一题 answer=A，点错误选项 E/M/S 之一
    const wrongBtn = w.findAll('.option-card').find((b) => ['E', 'M', 'S'].includes(b.text()))!
    await wrongBtn.trigger('click')
    await flushPromises()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(w.findAll('.option-card')).toHaveLength(4)
  })
})
