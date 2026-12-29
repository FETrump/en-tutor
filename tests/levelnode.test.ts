import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import LevelNode from '../src/components/LevelNode.vue'

const base = {
  levelId: 'u1l1',
  title: 'A – E',
  icon: 'A',
  unitColor: '#FFC93C',
  stars: 0,
  unlocked: true,
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('LevelNode 图标与状态', () => {
  it('文本图标渲染为最多 2 个字符的大字', () => {
    const w = mount(LevelNode, { props: { ...base, icon: 'Abc' } })
    expect(w.find('.node-text').text()).toBe('Ab')
    expect(w.find('img').exists()).toBe(false)
  })

  it('图片图标渲染 img 且 alt 为空（标题已提供语义）', () => {
    const w = mount(LevelNode, { props: { ...base, icon: '/emoji/cat.svg' } })
    const img = w.find('img')
    expect(img.attributes('src')).toBe('/emoji/cat.svg')
    expect(img.attributes('alt')).toBe('')
  })

  it('图片图标按 BASE_URL 拼接，子路径部署不显示破图', () => {
    vi.stubEnv('BASE_URL', '/en-tutor/')
    const w = mount(LevelNode, { props: { ...base, icon: '/emoji/cat.svg' } })
    expect(w.find('img').attributes('src')).toBe('/en-tutor/emoji/cat.svg')
  })

  it('未解锁时图标仍显示，并带小锁徽章', () => {
    const w = mount(LevelNode, { props: { ...base, unlocked: false } })
    expect(w.find('.node-icon').exists()).toBe(true)
    expect(w.find('.lock-badge').exists()).toBe(true)
    expect(w.find('.node').classes()).toContain('locked')
  })

  it('已通关显示对勾徽章与对应星数', () => {
    const w = mount(LevelNode, { props: { ...base, stars: 2 } })
    expect(w.find('.tick-badge').exists()).toBe(true)
    expect(w.findAll('.badge-star.on')).toHaveLength(2)
    expect(w.find('.lock-badge').exists()).toBe(false)
  })

  it('节点写入单元色 CSS 变量', () => {
    const w = mount(LevelNode, { props: base })
    expect(w.find('.node').attributes('style')).toContain('--unit')
  })

  it('文本图标带卡通字母色调类，不同字母有不同配色', () => {
    const a = mount(LevelNode, { props: base })
    expect(a.find('.node-text').classes()).toContain('tone-0')
    const b = mount(LevelNode, { props: { ...base, icon: 'B' } })
    expect(b.find('.node-text').classes()).toContain('tone-1')
  })

  it('图片图标不渲染卡通字母文本', () => {
    const w = mount(LevelNode, { props: { ...base, icon: '/emoji/cat.svg' } })
    expect(w.find('.node-text').exists()).toBe(false)
  })

  it('解锁关卡点击发出 open，锁定关卡不发出并轻晃后复位', async () => {
    vi.useFakeTimers()
    const unlocked = mount(LevelNode, { props: base })
    await unlocked.find('.node').trigger('click')
    expect(unlocked.emitted('open')).toEqual([['u1l1']])

    const locked = mount(LevelNode, { props: { ...base, unlocked: false } })
    await locked.find('.node').trigger('click')
    expect(locked.emitted('open')).toBeUndefined()
    expect(locked.find('.node').classes()).toContain('shake')
    vi.advanceTimersByTime(500)
    await locked.vm.$nextTick()
    expect(locked.find('.node').classes()).not.toContain('shake')
  })
})
