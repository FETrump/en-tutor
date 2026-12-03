import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import TabBar from '../src/components/TabBar.vue'

const Blank = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Blank },
      { path: '/phonics', name: 'phonics', component: Blank },
      { path: '/profile', name: 'profile', component: Blank },
    ],
  })
}

describe('底部主导航', () => {
  it('渲染首页 / 音标 / 我的三个 tab，当前路由高亮', async () => {
    const router = makeRouter()
    await router.push('/phonics')
    await router.isReady()
    const w = mount(TabBar, { global: { plugins: [router] } })

    const tabs = w.findAll('.tab')
    // 只有图标，文字标签改用无障碍名称，屏幕阅读器仍能读到 tab 名称
    expect(tabs.map((t) => t.attributes('aria-label'))).toEqual(['首页', '音标', '我的'])
    expect(w.find('.tab-label').exists()).toBe(false)
    expect(tabs[1].classes()).toContain('active')
    expect(tabs[1].attributes('aria-current')).toBe('page')
    expect(tabs[0].classes()).not.toContain('active')
  })

  it('点击 tab 切换路由，当前 tab 不重复跳转', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(TabBar, { global: { plugins: [router] } })

    await w.findAll('.tab')[2].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/profile')

    await w.findAll('.tab')[2].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/profile')
  })
})
