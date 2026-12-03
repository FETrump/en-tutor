import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import content from '../src/content/units.json'
import prompts from '../src/content/prompts.json'
import voiceMap from '../src/content/voice-map.json'

type Question = { type: string; speak?: string }

/**
 * 与 scripts/make_voice.py 保持一致：收集需要预生成音频的英文文本。
 * 图片题单词故意不在这里：它们统一走系统语音，避免新增单词就要重跑生成脚本。
 */
function englishTexts(): string[] {
  const texts = new Set<string>(Object.values(prompts.en))
  for (const unit of content.units) {
    for (const level of unit.levels) {
      for (const question of level.questions as Question[]) {
        if (question.type === 'letter-pick' && question.speak) texts.add(question.speak)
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

describe('voice-map 覆盖全部预生成朗读文本', () => {
  it('每条英文指令与字母题内容都有音频', () => {
    for (const text of englishTexts()) assertHasAudio(`en:${text}`)
  })

  it('不再保留已废弃的图片拼读音频条目', () => {
    const expected = new Set(englishTexts().map((text) => `en:${text}`))
    const actual = Object.keys(voiceMap as Record<string, string>).filter((key) => key.startsWith('en:'))
    // 图片题已改为系统语音，en:D, dog 之类的旧条目和音频必须清理掉
    expect(actual.filter((key) => !expected.has(key))).toEqual([])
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
