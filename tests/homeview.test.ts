import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import HomeView from '../src/views/HomeView.vue'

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
})
