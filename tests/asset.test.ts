import { describe, it, expect } from 'vitest'
import { assetURL } from '../src/utils/asset'

describe('assetURL 公共素材路径解析', () => {
  it('拼接子路径部署的 BASE_URL，兼容有无前导斜杠', () => {
    expect(assetURL('/emoji/cat.svg', '/en-tutor/')).toBe('/en-tutor/emoji/cat.svg')
    expect(assetURL('emoji/cat.svg', '/en-tutor/')).toBe('/en-tutor/emoji/cat.svg')
  })

  it('根路径部署不产生双斜杠', () => {
    expect(assetURL('/emoji/cat.svg', '/')).toBe('/emoji/cat.svg')
    expect(assetURL('emoji/cat.svg', '/')).toBe('/emoji/cat.svg')
  })

  it('base 缺少结尾斜杠时自动补上', () => {
    expect(assetURL('/emoji/cat.svg', '/en-tutor')).toBe('/en-tutor/emoji/cat.svg')
  })

  it('完整 URL 与空路径原样返回', () => {
    expect(assetURL('https://cdn.example.com/a.svg', '/en-tutor/')).toBe('https://cdn.example.com/a.svg')
    expect(assetURL('', '/en-tutor/')).toBe('')
  })
})
