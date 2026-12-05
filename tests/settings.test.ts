import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import SettingsView from '../src/views/SettingsView.vue'
import { PHONETIC_STORAGE_KEY, resetPhoneticSettingSingleton } from '../src/composables/usePhoneticSetting'
import { useProgress } from '../src/composables/useProgress'

const progress = useProgress()

async function mountSettings() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/settings', component: SettingsView },
    ],
  })
  await router.push('/settings')
  await router.isReady()
  const w = mount(SettingsView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

describe('家长设置', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetPhoneticSettingSingleton()
    progress.resetAll()
  })

  it('图片音标默认关闭，勾选后落盘', async () => {
    const w = await mountSettings()
    const input = w.find('.phonetic-row input')
    expect((input.element as HTMLInputElement).checked).toBe(false)

    await input.setValue(true)

    expect(window.localStorage.getItem(PHONETIC_STORAGE_KEY)).toBe('1')
  })

  it('勾选某关时连同其上方所有关卡一起勾选', async () => {
    const w = await mountSettings()
    const unit1 = w.findAll('.set-unit')[0]
    const rows = unit1.findAll('.set-row')

    await rows[2].find('input').setValue(true)

    expect(progress.getStars('u1l1')).toBe(1)
    expect(progress.getStars('u1l2')).toBe(1)
    expect(progress.getStars('u1l3')).toBe(1)
    expect(progress.getStars('u1l4')).toBe(0)
  })

  it('清空进度需要二次确认', async () => {
    progress.recordResult('u1l1', 3)
    const w = await mountSettings()
    const btn = w.find('.reset-btn')

    await btn.trigger('click')
    expect(progress.getStars('u1l1')).toBe(3)
    expect(btn.text()).toContain('再点一次')

    await btn.trigger('click')
    expect(progress.getStars('u1l1')).toBe(0)
  })
})
