import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import ProfileView from '../src/views/ProfileView.vue'
import { useProgress } from '../src/composables/useProgress'
import content from '../src/content/units.json'
import type { Unit } from '../src/types/content'
import { countTotalWords } from '../src/utils/phonics'

const Blank = { template: '<div />' }
const progress = useProgress()
const totalLevels = (content.units as Unit[]).flatMap((u) => u.levels).length
const wordCount = countTotalWords(content.units as Unit[])

async function mountProfile() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profile', component: ProfileView },
      { path: '/settings', component: Blank },
    ],
  })
  await router.push('/profile')
  await router.isReady()
  return mount(ProfileView, { global: { plugins: [router] } })
}

describe('「我的」页', () => {
  beforeEach(() => {
    window.localStorage.clear()
    progress.resetAll()
  })

  it('汇总星星、通关关卡与单词卡片数', async () => {
    progress.recordResult('u1l1', 3)
    progress.recordResult('u2l1', 1)
    const w = await mountProfile()
    await flushPromises()

    expect(w.find('.hero-stars').text()).toContain('4')
    const nums = w.findAll('.stat-num').map((n) => n.text())
    expect(nums[0]).toBe(`2/${totalLevels}`)
    expect(nums[1]).toBe('4')
    expect(nums[2]).toBe(String(wordCount))
    expect(w.findAll('.stat-label').map((n) => n.text())).toContain('单词总数')
  })

  it('按单元显示通关进度，并能进入家长设置', async () => {
    progress.recordResult('u1l1', 2)
    const w = await mountProfile()

    const rows = w.findAll('.unit-row')
    expect(rows).toHaveLength(12)
    expect(rows[0].text()).toContain('1/7 关')
    expect(rows[0].find('.bar-fill').attributes('style')).toContain('width: 14%')

    await w.find('.settings-btn').trigger('click')
    await flushPromises()
    expect(w.find('.settings-btn').exists()).toBe(true)
  })
})
