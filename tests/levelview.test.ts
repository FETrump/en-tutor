import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import LevelView from '../src/views/LevelView.vue'
import content from '../src/content/units.json'
import { STORAGE_KEY } from '../src/composables/useProgress'

// 共享 spy：便于断言朗读内容（每次 useTTS() 返回同一实例）
const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useTTS', () => ({
  useTTS: () => ({ speak: speakSpy, isAvailable: () => true }),
}))
vi.mock('../src/composables/useAudio', () => ({
  useAudio: () => ({
    playCorrect: vi.fn(),
    playWrong: vi.fn(),
    playComplete: vi.fn(),
    playStar: vi.fn(),
  }),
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

/** 按中文释义定位图片卡片 */
function findImage(w: Awaited<ReturnType<typeof mountLevel>>, alt: string) {
  return w.findAll('.image-card').find((b) => b.find('img').attributes('alt') === alt)!
}

describe('LevelView 答题流程', () => {
  beforeEach(() => {
    localStorage.clear()
    speakSpy.mockClear()
  })

  it('渲染第一题的 4 个字母选项与进度条', async () => {
    const w = await mountLevel('u1l1')
    expect(w.findAll('.option-card')).toHaveLength(4)
    expect(w.find('.progress-track').exists()).toBe(true)
    expect(w.find('.progress-fill').attributes('style')).toContain('20%')
  })

  it('答对后立即显示 +1 奖励浮层', async () => {
    const w = await mountLevel('u1l1')
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    expect(w.find('.reward').exists()).toBe(true)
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

  it('U2 听音选图：渲染 4 张图片，选对后推进到下一题', async () => {
    const w = await mountLevel('u2l1')
    expect(w.findAll('.image-card')).toHaveLength(4)
    expect(w.find('.q-counter').text()).toBe('1 / 4')

    await findImage(w, '猫').trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()

    expect(w.find('.q-counter').text()).toBe('2 / 4')
  })

  it('U2 听音选图：朗读先念首字母再念单词（C, cat）', async () => {
    await mountLevel('u2l1')
    expect(speakSpy).toHaveBeenCalledWith('C, cat')
  })

  it('U2 选错图片不推进、不写进度，可重试', async () => {
    const w = await mountLevel('u2l1')
    await findImage(w, '狗').trigger('click')
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('1 / 4')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(findImage(w, '狗').classes()).toContain('shake')
  })
})
