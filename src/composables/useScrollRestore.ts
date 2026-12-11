import { nextTick, onBeforeUnmount, onMounted } from 'vue'

/** 首页滚动位置持久化 key，仅用于返回首页时恢复视觉位置 */
export const SCROLL_STORAGE_KEY = 'en-tutor-home-scroll'

function readSaved(): number {
  try {
    const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY)
    const value = raw ? Number(raw) : 0
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    // 隐私模式或存储被禁用时静默降级，不阻塞页面
    return 0
  }
}

function writeSaved(y: number): void {
  try {
    sessionStorage.setItem(SCROLL_STORAGE_KEY, String(Math.max(0, Math.round(y))))
  } catch {
    // 忽略存储异常
  }
}

/**
 * 首页滚动位置记忆：离开时记录 window.scrollY，重新进入时在渲染完成后恢复，
 * 让「进关卡学习 → 返回首页」仍停在原来的关卡位置。
 */
export function useScrollRestore(): void {
  onBeforeUnmount(() => {
    writeSaved(window.scrollY)
  })

  onMounted(async () => {
    const y = readSaved()
    if (y <= 0) return
    await nextTick()
    // 等一帧确保布局高度已确定，避免恢复位置被截断
    requestAnimationFrame(() => {
      window.scrollTo(0, y)
    })
  })
}
