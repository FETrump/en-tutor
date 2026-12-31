import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import HomeView from '../src/views/HomeView.vue'
import content from '../src/content/units.json'
import type { Unit } from '../src/types/content'
import { useProgress } from '../src/composables/useProgress'

const progress = useProgress()
const units = content.units as Unit[]

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: HomeView },
      { path: '/level/:id', component: { template: '<div />' } },
      { path: '/settings', component: { template: '<div />' } },
    ],
  })
}

describe('主页关卡地图', () => {
  beforeEach(() => {
    window.localStorage.clear()
    progress.resetAll()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('单元头部显示本地图标，关卡节点显示图标与单元色', async () => {
    vi.stubEnv('BASE_URL', '/en-tutor/')
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(HomeView, { global: { plugins: [router] } })

    const badges = w.findAll('.unit-badge img')
    expect(badges.map((b) => b.attributes('src'))).toEqual([
      '/en-tutor/emoji/abc.svg',
      '/en-tutor/emoji/cat.svg',
      '/en-tutor/emoji/abc.svg',
      '/en-tutor/emoji/shirt.svg',
      '/en-tutor/emoji/cup.svg',
      '/en-tutor/emoji/family.svg',
      '/en-tutor/emoji/house.svg',
      '/en-tutor/emoji/spoon.svg',
      '/en-tutor/emoji/happy.svg',
      '/en-tutor/emoji/book.svg',
      '/en-tutor/emoji/people.svg',
      '/en-tutor/emoji/star.svg',
      '/en-tutor/emoji/bread.svg',
      '/en-tutor/emoji/cake.svg',
      '/en-tutor/emoji/lion.svg',
      '/en-tutor/emoji/panda.svg',
      '/en-tutor/emoji/phone.svg',
      '/en-tutor/emoji/moon.svg',
      '/en-tutor/emoji/flower.svg',
      '/en-tutor/emoji/trophy.svg',
    ])
    expect(badges[0].attributes('alt')).toBe('')

    const firstNode = w.find('.node')
    expect(firstNode.find('.node-text').text()).toBe('A')
    expect(firstNode.attributes('style')).toContain('--unit')

    const animalNode = w.find('.node[aria-label^="动物 1"]')
    expect(animalNode.find('img').attributes('src')).toBe('/en-tutor/emoji/cat.svg')
  })

  it('每个单元道路两侧渲染 4 个循环载具装饰且不拦截点击', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(HomeView, { global: { plugins: [router] } })

    const paths = w.findAll('.node-path')
    expect(paths.length).toBeGreaterThan(1)
    for (const path of paths) {
      const decor = path.findAll('.path-decor')
      expect(decor.length).toBeGreaterThanOrEqual(2)
      expect(decor.length).toBeLessThanOrEqual(4)
      for (const item of decor) {
        expect(item.attributes('aria-hidden')).toBe('true')
        expect(item.find('img').exists()).toBe(true)
      }
    }
    expect(paths[4].findAll('.path-decor')).toHaveLength(3)
    expect(paths[5].findAll('.path-decor')).toHaveLength(2)
    const first = paths[0].findAll('.path-decor img').map((i) => i.attributes('src'))
    const second = paths[1].findAll('.path-decor img').map((i) => i.attributes('src'))
    expect(first).not.toEqual(second)
  })

  it('全部关卡通关后循环展示第一关，并可在滚动到底部时继续追加复习轮次', async () => {
    for (const unit of units) {
      for (const level of unit.levels) progress.setLevelCompleted(level.id, 3)
    }
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(HomeView, { global: { plugins: [router] } })

    const cards = w.findAll('.unit-card')
    expect(cards).toHaveLength(units.length * 2)
    expect(cards[units.length].find('.node-text').text()).toBe('A')

    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(w.findAll('.unit-card')).toHaveLength(units.length * 3)
    w.unmount()
  })

  it('还有关卡未通关时不循环展示', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(HomeView, { global: { plugins: [router] } })

    expect(w.findAll('.unit-card')).toHaveLength(units.length)
    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(w.findAll('.unit-card')).toHaveLength(units.length)
    w.unmount()
  })
})
