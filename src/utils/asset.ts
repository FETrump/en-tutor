/**
 * 解析 `public/` 下的素材路径。
 * 数据里统一存 `/emoji/x.svg`，运行时拼上 Vite 的 BASE_URL，
 * 保证本地预览、根路径部署和 GitHub Pages 子路径（如 `/en-tutor/`）都能加载。
 * @param src 数据中的素材路径，可带或不带前导斜杠
 * @param base 构建基路径，默认取 import.meta.env.BASE_URL
 * @returns 可直接用于 img src 的地址
 */
export function assetURL(src: string, base = import.meta.env.BASE_URL): string {
  if (!src) return ''
  // 完整 URL、data URI、blob 已是可用地址，不再拼接前缀
  if (/^(https?:|data:|blob:)/i.test(src)) return src
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${src.replace(/^\//, '')}`
}
