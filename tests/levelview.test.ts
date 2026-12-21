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
const audioSpies = vi.hoisted(() => ({
  playDing: vi.fn(),
  playCorrect: vi.fn(),
  playWrong: vi.fn(),
  playComplete: vi.fn(),
  playStar: vi.fn(),
}))
vi.mock('../src/composables/useAudio', () => ({ useAudio: () => audioSpies }))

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

/** 点击底部按钮（检查 / 继续） */
async function tapBottom(w: Awaited<ReturnType<typeof mountLevel>>) {
  await w.find('.check-btn').trigger('click')
  await flushPromises()
}

/** 选中 -> 检查 -> 继续，完整走完一道题 */
async function answerAndContinue(
  w: Awaited<ReturnType<typeof mountLevel>>,
  option: ReturnType<typeof w.find>,
) {
  await option.trigger('click')
  await flushPromises()
  await tapBottom(w)
  await tapBottom(w)
}

describe('LevelView 答题流程', () => {
  beforeEach(() => {
    localStorage.clear()
    speakSpy.mockClear()
    audioSpies.playDing.mockClear()
    audioSpies.playWrong.mockClear()
  })

  it('渲染第一题的 4 个字母选项与进度条', async () => {
    const w = await mountLevel('u1l1')
    expect(w.findAll('.option-card')).toHaveLength(4)
    expect(w.find('.progress-track').exists()).toBe(true)
    expect(w.find('.progress-fill').attributes('style')).toContain('20%')
  })

  it('底部检查按钮默认禁用，选中答案后变为可点', async () => {
    const w = await mountLevel('u1l1')
    const check = w.find('.check-btn')
    expect(check.text()).toBe('检查')
    expect(check.attributes('disabled')).toBeDefined()

    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    expect(w.find('.check-btn').attributes('disabled')).toBeUndefined()
  })

  it('检查答对后显示「正确」，按钮变「继续」，点继续才进入下一题', async () => {
    const w = await mountLevel('u1l1')
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    await tapBottom(w)

    expect(w.find('.answer-correct').text()).toContain('正确')
    expect(w.find('.check-btn').text()).toBe('继续')
    expect(audioSpies.playDing).toHaveBeenCalledTimes(1)
    // 还没点继续，题目不应推进
    expect(w.find('.q-counter').text()).toBe('1 / 5')

    await tapBottom(w)
    expect(w.find('.q-counter').text()).toBe('2 / 5')
    expect(w.find('.answer-correct').exists()).toBe(false)
    expect(w.find('.check-btn').text()).toBe('检查')
  })

  it('答对后不再出现彩带与 +1 浮层', async () => {
    const w = await mountLevel('u1l1')
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    await tapBottom(w)
    expect(w.find('.reward').exists()).toBe(false)
    expect(w.find('.confetti-layer').exists()).toBe(false)
  })

  it('单词题检查通过后显示中文解释', async () => {
    const w = await mountLevel('u2l1')
    await findImage(w, '猫').trigger('click')
    await flushPromises()
    await tapBottom(w)
    expect(w.find('.answer-explain').text()).toBe('猫')
  })

  it('图片卡：点错只选中，点检查才提示错误', async () => {
    const w = await mountLevel('u2l1')
    const wrong = findImage(w, '狗')
    await wrong.trigger('click')
    await flushPromises()
    expect(wrong.classes()).toContain('picked')
    expect(wrong.classes()).not.toContain('shake')
    expect(audioSpies.playWrong).not.toHaveBeenCalled()

    await tapBottom(w)
    expect(audioSpies.playWrong).toHaveBeenCalledTimes(1)
    expect(wrong.classes()).toContain('shake')
  })

  it('句子题检查通过后显示整句中文解释', async () => {
    const w = await mountLevel('u3l4')
    for (const word of ['It', 'is', 'a', 'cat.']) {
      await w.findAll('.word-chip').find((c) => c.text() === word)!.trigger('click')
      await flushPromises()
    }
    await tapBottom(w)
    expect(w.find('.answer-explain').text()).toBe('这是一只猫。')
  })

  it('句子题：点词块不判错，排错顺序点检查才提示错误', async () => {
    const w = await mountLevel('u3l4')
    audioSpies.playWrong.mockClear()
    // 先点非首词：不提示错误，只填入槽位
    await w.findAll('.word-chip').find((c) => c.text() === 'is')!.trigger('click')
    await flushPromises()
    expect(audioSpies.playWrong).not.toHaveBeenCalled()
    expect(w.findAll('.slot.filled')).toHaveLength(1)
    expect(w.find('.check-btn').attributes('disabled')).toBeDefined()

    // 补满成错误语序后点检查，才提示错误并停留本题
    for (const word of ['It', 'a', 'cat.']) {
      await w.findAll('.word-chip').find((c) => c.text() === word)!.trigger('click')
      await flushPromises()
    }
    await tapBottom(w)
    expect(audioSpies.playWrong).toHaveBeenCalledTimes(1)
    expect(w.find('.q-counter').text()).toBe('1 / 4')
    expect(w.find('.slot-row').classes()).toContain('shake')
  })

  it('句子题：槽位可退回词块重新排列', async () => {
    const w = await mountLevel('u3l4')
    await w.findAll('.word-chip').find((c) => c.text() === 'is')!.trigger('click')
    await flushPromises()
    await w.findAll('.slot.filled')[0].trigger('click')
    await flushPromises()
    expect(w.findAll('.slot.filled')).toHaveLength(0)
    expect(w.find('.check-btn').attributes('disabled')).toBeDefined()
  })

  it('答对全部题目后记录 3 星', async () => {
    const w = await mountLevel('u1l1')
    const level = content.units[0].levels[0]
    for (const q of level.questions) {
      if (q.type !== 'letter-pick') continue
      const btn = w.findAll('.option-card').find((b) => b.text() === q.answer)!
      await answerAndContinue(w, btn)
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
    await tapBottom(w)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(w.find('.q-counter').text()).toBe('1 / 5')
    expect(wrongBtn.classes()).toContain('shake')
  })

  it('U2 听音选图：选对并检查后推进到下一题', async () => {
    const w = await mountLevel('u2l1')
    expect(w.findAll('.image-card')).toHaveLength(4)
    expect(w.find('.q-counter').text()).toBe('1 / 4')

    await answerAndContinue(w, findImage(w, '猫'))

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
    await flushPromises()
    await tapBottom(w)
    await new Promise((r) => setTimeout(r, 350))
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }])
  })

  it('同一关卡点继续切到下一题时只读题目内容', async () => {
    const w = await mountLevel('u1l1')
    await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
    await flushPromises()
    speakSpy.mockClear()
    await tapBottom(w) // 检查
    await tapBottom(w) // 继续
    expect(w.find('.q-counter').text()).toBe('2 / 5')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'B' }])
  })

  it('U2 点继续切到下一张卡片时只读单词', async () => {
    const w = await mountLevel('u2l1')
    await findImage(w, '猫').trigger('click')
    await flushPromises()
    speakSpy.mockClear()
    await tapBottom(w) // 检查
    await tapBottom(w) // 继续
    // 整个切题过程只应发生一次朗读，且不带引导语
    expect(speakSpy).toHaveBeenCalledTimes(1)
    // 与手动点音标一致，只读单词本身，走同一个系统语音
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'dog' }])
  })

  it('点喇叭「再听一遍」重读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    // 慢速按钮在前，常速按钮在后
    await w.findAll('.speaker-btn')[1].trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'A' }], expect.any(Object))
  })

  it('题目卡把黄色慢速按钮排在常速喇叭前面', async () => {
    const w = await mountLevel('u1l1')
    const btns = w.findAll('.speaker-btn')
    expect(btns).toHaveLength(2)
    expect(btns[0].attributes('aria-label')).toBe('慢速再听一遍')
    expect(btns[1].attributes('aria-label')).toBe('再听一遍')
  })

  it('点慢速按钮以 0.7 倍速重读题目内容', async () => {
    const w = await mountLevel('u1l1')
    speakSpy.mockClear()
    await w.findAll('.speaker-btn')[0].trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith(
      [{ text: 'A' }],
      expect.any(Object),
      { rate: 0.7 },
    )
  })

  it('U2 点喇叭只重读单词，不念拼读字母', async () => {
    const w = await mountLevel('u2l1')
    speakSpy.mockClear()
    await w.findAll('.speaker-btn')[1].trigger('click')
    expect(speakSpy).toHaveBeenLastCalledWith([{ text: 'cat' }], expect.any(Object))
  })

  it('U2 选错图片不推进、不写进度，可重试', async () => {
    const w = await mountLevel('u2l1')
    await findImage(w, '狗').trigger('click')
    await flushPromises()
    await tapBottom(w)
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

  it('U3 拼读题：喇叭、音块、合起来读整合在同一工具栏', async () => {
    const w = await mountLevel('u3l1')
    expect(w.find('.prompt-card').exists()).toBe(false)
    const toolbar = w.find('.blend-toolbar')
    expect(toolbar.exists()).toBe(true)
    expect(toolbar.find('.speaker-btn').exists()).toBe(true)
    expect(toolbar.findAll('.sound-chip')).toHaveLength(3)
    expect(toolbar.find('.blend-btn').exists()).toBe(true)
    expect(toolbar.find('.q-hint').text()).toContain('合起来读')
  })

  it('U3 句子题：进关只朗读完整句子', async () => {
    await mountLevel('u3l4')
    expect(speakSpy).toHaveBeenCalledWith([{ text: 'It is a cat.' }])
  })

  it('U3 拼读题：选对图片并检查后推进', async () => {
    const w = await mountLevel('u3l1')
    const cat = w.findAll('.image-card').find((b) => b.find('img').attributes('alt') === '猫')!
    await answerAndContinue(w, cat)
    expect(w.find('.q-counter').text()).toBe('2 / 6')
  })

  it('配对题全部配对后检查，播放正确提示音', async () => {
    const w = await mountLevel('u1l6')
    const level = content.units[0].levels.find((l) => l.id === 'u1l6')!
    const pairs = (level.questions[0] as { pairs: [string, string][] }).pairs
    for (const [up, low] of pairs) {
      await w.findAll('.pair-card').find((b) => b.text() === up)!.trigger('click')
      await w.findAll('.pair-card').find((b) => b.text() === low)!.trigger('click')
      await flushPromises()
    }
    await tapBottom(w)
    expect(w.find('.answer-correct').text()).toContain('正确')
    expect(audioSpies.playDing).toHaveBeenCalledTimes(1)
  })

  it('句子题排好句子后检查，播放正确提示音', async () => {
    const w = await mountLevel('u3l4')
    for (const word of ['It', 'is', 'a', 'cat.']) {
      await w.findAll('.word-chip').find((c) => c.text() === word)!.trigger('click')
      await flushPromises()
    }
    await tapBottom(w)
    expect(w.find('.answer-correct').text()).toContain('正确')
    expect(audioSpies.playDing).toHaveBeenCalledTimes(1)
  })
})
