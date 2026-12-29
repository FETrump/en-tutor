import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { BASE_REWARD, REWARD_POOL } from '../src/utils/celebration'

describe('激励动画本地素材', () => {
  it('基础闪电与载具池的图标文件都在 public 下存在', () => {
    for (const reward of [BASE_REWARD, ...REWARD_POOL]) {
      const file = resolve('public', reward.src.replace(/^\//, ''))
      expect(existsSync(file), `${reward.kind} 缺少 ${reward.src}`).toBe(true)
    }
  })
})
