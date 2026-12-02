import sharp from 'sharp'

/** 由 SVG 主图标导出 PWA/iOS 所需 PNG 尺寸 */
const SRC = 'public/icon.svg'
await sharp(SRC).resize(192, 192).png().toFile('public/icon-192.png')
await sharp(SRC).resize(512, 512).png().toFile('public/icon-512.png')
await sharp(SRC).resize(180, 180).png().toFile('public/apple-touch-icon.png')
console.log('图标生成完成')
