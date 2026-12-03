import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import LevelView from '../src/views/LevelView.vue'
import content from '../src/content/units.json'
import { STORAGE_KEY } from '../src/composables/useProgress'

// 共享 spy：便于断言朗读内容（每次 useSpeech() 返回同一实例）
const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', () => ({
  useSpeech: () => ({
    speak: speakSpy,
    speakSequence: speakSpy,
    cancel: vi.fn(),
    isAvailable: () => true,
  }),
  unlockAudio: vi.fn(),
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

  it('U2 听音选图：朗读先念英文指令、中文解释，再念单词', async () => {
    await mountLevel('u2l1')
    expect(speakSpy).toHaveBeenCalledWith([
      { text: 'Listen and choose the picture' },
      { text: '听一听，选出正确的图片', lang: 'zh' },
      { text: 'cat' },
    ])
  })

  it('字母题：朗读英文指令、中文解释和字母', async () => {
    await mountLevel('u1l1')
    expect(speakSpy).toHaveBeenCalledWith([
      { text: 'Listen and choose the letter' },
      { text: '听一听，选出正确的字母', lang: 'zh' },
      { text: 'A' },
    ])
  })

  it('配对题：朗读英文指令和屏幕上的同一句中文提示', async () => {
    await mountLevel('u1l6')
    expect(speakSpy).toHaveBeenCalledWith([
      { text: 'Match the pairs' },
      { text: '先点左边，再点右边，帮字母找到好朋友', lang: 'zh' },
    ])
  })

  it('答错后只重读题目内容，不重复指令', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    const wrongBtn = w.findAll('.option-card').find((b) => ['E', 'M', 'S'].includes(b.text()))!
    await wrongBtn.trigger('click')
    await new Promise((r) => setTimeout(r, 350))
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }])
  })

  it('同一关卡切到下一题时只读题目内容，不再重复引导语', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('2 / 5')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'B' }])
  })

  it('U2 切到下一张卡片时只读题目内容，不再重复引导语', async () => {
    const w = await mountLevel('u2l1')
    speakSpy.mockClear()
    await findImage(w, '猫').trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()
    // 整个切题过程只应发生一次朗读，且不带引导语
    expect(speakSpy).toHaveBeenCalledTimes(1)
    // 与手动点音标一致，只读单词本身，走同一个系统语音
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'dog' }])
  })

  it('点喇叭「再听一遍」只重读题目内容，不重复引导语', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.find('.speaker-btn').trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }])
  })

  it('U2 点喇叭只重读单词，不念拼读字母和引导语', async () => {
    const w = await mountLevel('u2l1')
    speakSpy.mockClear()
    await w.find('.speaker-btn').trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'cat' }])
  })

  it('配对题点喇叭仍重读引导语（没有题目单词可读）', async () => {
    const w = await mountLevel('u1l6')
    speakSpy.mockClear()
    await w.find('.speaker-btn').trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([
      { text: 'Match the pairs' },
      { text: '先点左边，再点右边，帮字母找到好朋友', lang: 'zh' },
    ])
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
