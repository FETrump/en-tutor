import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import LevelView from '../src/views/LevelView.vue'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import { STORAGE_KEY } from '../src/composables/useProgress'

// 共享 spy：便于断言朗读内容（每次 useSpeech() 返回同一实例）
const { speakSpy } = vi.hoisted(() => ({ speakSpy: vi.fn(() => true) }))
vi.mock('../src/composables/useSpeech', () => ({
  SLOW_RATE: 0.7,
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

  it('U2 听音选图：进关只朗读单词，不念引导语', async () => {
    await mountLevel('u2l1')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'cat' }])
  })

  it('字母题：进关只朗读字母，不念引导语', async () => {
    await mountLevel('u1l1')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'A' }])
  })

  it('配对题：没有可读内容，进关不朗读，也不显示喇叭按钮', async () => {
    const w = await mountLevel('u1l6')
    expect(speakSpy).not.toHaveBeenCalled()
    expect(w.find('.speaker-btn').exists()).toBe(false)
    // 屏幕提示仍在，引导语只是不再朗读
    expect(w.find('.q-hint').text()).toContain(prompts.zh['match-pairs'])
  })

  it('答错后只重读题目内容，不重复指令', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    const wrongBtn = w.findAll('.option-card').find((b) => ['E', 'M', 'S'].includes(b.text()))!
    await wrongBtn.trigger('click')
    await new Promise((r) => setTimeout(r, 350))
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }])
  })

  it('同一关卡切到下一题时只读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('2 / 5')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'B' }])
  })

  it('U2 切到下一张卡片时只读单词', async () => {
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

  it('点喇叭「再听一遍」重读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.find('.speaker-btn').trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }], expect.any(Object))
  })

  it('题目卡并列渲染常速与慢速两颗喇叭按钮', async () => {
    const w = await mountLevel('u1l1')
    const btns = w.findAll('.speaker-btn')
    expect(btns).toHaveLength(2)
    expect(btns[0].attributes('aria-label')).toBe('再听一遍')
    expect(btns[1].attributes('aria-label')).toBe('慢速再听一遍')
  })

  it('点慢速按钮以 0.7 倍速重读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.findAll('.speaker-btn')[1].trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith(
      [{ text: 'A' }],
      expect.any(Object),
      { rate: 0.7 },
    )
  })

  it('U2 点喇叭只重读单词，不念拼读字母', async () => {
    const w = await mountLevel('u2l1')
    speakSpy.mockClear()
    await w.find('.speaker-btn').trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'cat' }], expect.any(Object))
  })

  it('U2 选错图片不推进、不写进度，可重试', async () => {
    const w = await mountLevel('u2l1')
    await findImage(w, '狗').trigger('click')
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('1 / 4')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(findImage(w, '狗').classes()).toContain('shake')
  })

  it('U3 拼读题：进关朗读 3 个音块再读完整单词', async () => {
    await mountLevel('u3l1')
    expect(speakSpy).toHaveBeenCalledWith([
      { text: 'kuh' },
      { text: 'ah' },
      { text: 'tuh' },
      { text: 'cat' },
    ])
  })

  it('U3 句子题：进关只朗读完整句子', async () => {
    await mountLevel('u3l4')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'It is a cat.' }])
  })

  it('U3 拼读题：选对图片后推进', async () => {
    const w = await mountLevel('u3l1')
    const cat = w.findAll('.image-card').find((b) => b.find('img').attributes('alt') === '猫')!
    await cat.trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('2 / 6')
  })

  it('U5 字母组合题：进关朗读单词，不念引导语', async () => {
    await mountLevel('u5l1')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'ship' }])
  })

  it('U5 字母组合题：选对后推进', async () => {
    const w = await mountLevel('u5l1')
    const sh = w.findAll('.digraph-card').find((b) => b.text() === 'sh')!
    await sh.trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 700))
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('2 / 5')
  })

  it('U5 字母组合题：选错不推进，可重试', async () => {
    const w = await mountLevel('u5l1')
    const wrong = w.findAll('.digraph-card').find((b) => b.text() !== 'sh')!
    await wrong.trigger('click')
    await flushPromises()
    expect(w.find('.q-counter').text()).toBe('1 / 5')
    expect(wrong.classes()).toContain('shake')
  })
})
