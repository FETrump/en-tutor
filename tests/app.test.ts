import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../src/App.vue'

const Blank = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Blank, meta: { tabbar: true } },
      { path: '/phonics', name: 'phonics', component: Blank, meta: { tabbar: true } },
      { path: '/level/:id', name: 'level', component: Blank },
    ],
  })
}

describe('App 壳层', () => {
  it('主页面渲染底部导航，不再有竖屏旋转遮罩', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(App, { global: { plugins: [router], stubs: { RouterView: true } } })

    expect(w.find('.rotate-tip').exists()).toBe(false)
    expect(w.find('.tabbar').exists()).toBe(true)
    expect(w.findAll('.tab')).toHaveLength(3)
  })

  it('答题页隐藏底部导航，避免误触离开', async () => {
    const router = makeRouter()
    await router.push('/level/u1l1')
    await router.isReady()
    const w = mount(App, { global: { plugins: [router], stubs: { RouterView: true } } })

    expect(w.find('.tabbar').exists()).toBe(false)
  })
})
