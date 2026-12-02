import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import voiceMap from '../src/content/voice-map.json'

type Question = { type: string; speak?: string; phonics?: string }

/** 与 scripts/make_voice.py 保持一致：收集运行时真正会朗读的英文文本 */
function englishTexts(): string[] {
  const texts = new Set<string>(Object.values(prompts.en))
  for (const unit of content.units) {
    for (const level of unit.levels) {
      for (const question of level.questions as Question[]) {
        if (question.type === 'letter-pick' && question.speak) texts.add(question.speak)
        if (question.type === 'image-pick' && question.speak) {
          texts.add(question.phonics ? `${question.phonics}, ${question.speak}` : question.speak)
        }
      }
    }
  }
  return [...texts]
}

function assertHasAudio(key: string): void {
  const path = (voiceMap as Record<string, string>)[key]
  expect(path, `voice-map 缺少 ${key}，请运行 npm run voice`).toBeTruthy()
  expect(existsSync(resolve(process.cwd(), 'public', path)), `音频文件不存在：${path}`).toBe(true)
}

describe('voice-map 覆盖全部朗读文本', () => {
  it('每条英文指令与题目内容都有音频', () => {
    for (const text of englishTexts()) assertHasAudio(`en:${text}`)
  })

  it('每个中文提示都有女声与男声两份音频', () => {
    for (const text of Object.values(prompts.zh)) {
      assertHasAudio(`zh:xiaoyi:${text}`)
      assertHasAudio(`zh:yunxi:${text}`)
    }
  })

  it('映射路径统一指向 voice/ 目录', () => {
    for (const path of Object.values(voiceMap as Record<string, string>)) {
      expect(path.startsWith('voice/')).toBe(true)
      expect(path.endsWith('.mp3')).toBe(true)
    }
  })
})
