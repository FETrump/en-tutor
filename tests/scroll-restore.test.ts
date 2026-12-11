import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { SCROLL_STORAGE_KEY, useScrollRestore } from '../src/composables/useScrollRestore'

const Comp = defineComponent({
  setup() {
    useScrollRestore()
    return () => h('div')
  },
})

function setScrollY(value: number): void {
  Object.defineProperty(window, 'scrollY', { value, configurable: true })
}

describe('首页滚动位置记忆', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
    setScrollY(0)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    setScrollY(0)
  })

  it('离开时保存滚动位置，返回时恢复', async () => {
    setScrollY(320)
    mount(Comp).unmount()
    expect(sessionStorage.getItem(SCROLL_STORAGE_KEY)).toBe('320')

    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    mount(Comp)
    await nextTick()
    vi.runAllTimers()

    expect(scrollTo).toHaveBeenCalledWith(0, 320)
  })

  it('没有历史位置时保持在顶部', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    mount(Comp)
    await nextTick()
    vi.runAllTimers()

    expect(scrollTo).not.toHaveBeenCalled()
  })
})
