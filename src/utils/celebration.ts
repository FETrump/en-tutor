/** 结算页小汽车庆祝动画等级：已通关卡越多，效果越丰富 */
export type CarTier = 1 | 2 | 3 | 4

/** 每累计通关 20 关提升一级，最高 4 级 */
export function carTier(completedLevels: number): CarTier {
  if (!Number.isFinite(completedLevels) || completedLevels <= 0) return 1
  return Math.min(4, Math.max(1, Math.ceil(completedLevels / 20))) as CarTier
}
