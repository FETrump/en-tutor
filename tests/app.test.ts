import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../src/App.vue'

describe('App 壳层', () => {
  it('只渲染路由出口，不再有竖屏旋转遮罩', () => {
    const w = mount(App, { global: { stubs: { RouterView: true } } })
    expect(w.find('.rotate-tip').exists()).toBe(false)
  })
})
