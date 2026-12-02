import { mkdir, writeFile } from 'node:fs/promises'

/** 从 jdecked/twemoji（CC-BY 4.0）下载 SVG 到 public/emoji，保证离线可用 */
const FILES = {
  'star.svg': '1f31f',
  'lock.svg': '1f512',
  'trophy.svg': '1f3c6',
  'abc.svg': '1f520',
}
const BASE = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg'

await mkdir('public/emoji', { recursive: true })
for (const [name, code] of Object.entries(FILES)) {
  const res = await fetch(`${BASE}/${code}.svg`)
  if (!res.ok) throw new Error(`下载失败 ${code}: ${res.status}`)
  await writeFile(`public/emoji/${name}`, await res.text())
  console.log('已下载', name)
}
