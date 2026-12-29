/** 结算页小汽车庆祝动画等级：已通关卡越多，效果越丰富 */
export type CarTier = 1 | 2 | 3 | 4

/** 每累计通关 20 关提升一级，最高 4 级 */
export function carTier(completedLevels: number): CarTier {
  if (!Number.isFinite(completedLevels) || completedLevels <= 0) return 1
  return Math.min(4, Math.max(1, Math.ceil(completedLevels / 20))) as CarTier
}

/** 答题成功动画的图标种类 */
export type RewardKind =
  | 'lightning'
  | 'helicopter'
  | 'carrier'
  | 'tank'
  | 'ship'
  | 'rocket'
  | 'plane'
  | 'train'
  | 'car'
  | 'truck'

/** 一条成功动画配置：kind 决定动效样式，src 为本地素材 */
export interface RewardDef {
  kind: RewardKind
  src: string
  label: string
}

/** 每题答对的基础反馈：短促闪电 */
export const BASE_REWARD: RewardDef = { kind: 'lightning', src: '/emoji/lightning.svg', label: '闪电' }

/** 连对里程碑随机抽取的载具池；首页道路装饰也从此池轮换 */
export const REWARD_POOL: readonly RewardDef[] = [
  { kind: 'helicopter', src: '/emoji/helicopter.svg', label: '直升机' },
  { kind: 'carrier', src: '/emoji/carrier.svg', label: '航母' },
  { kind: 'tank', src: '/emoji/tank.svg', label: '坦克' },
  { kind: 'ship', src: '/emoji/ship.svg', label: '轮船' },
  { kind: 'rocket', src: '/emoji/rocket.svg', label: '火箭' },
  { kind: 'plane', src: '/emoji/plane.svg', label: '飞机' },
  { kind: 'train', src: '/emoji/train.svg', label: '火车' },
  { kind: 'car', src: '/emoji/car.svg', label: '赛车' },
  { kind: 'truck', src: '/emoji/truck.svg', label: '卡车' },
]

/** 基础闪电反馈时长（ms） */
export const BASE_REWARD_MS = 900
/** 载具大动画时长（ms） */
export const BIG_REWARD_MS = 1600
/** 连续答对多少题触发一次大动画 */
export const STREAK_MILESTONE = 3

/**
 * 选择本题的奖励动画：非连对里程碑返回基础闪电；
 * 里程碑从载具池随机抽取并避开上一次出现的载具，避免连续重复。
 */
export function pickReward(
  streak: number,
  lastKind: RewardKind | null = null,
  random: () => number = Math.random,
): RewardDef {
  if (!Number.isFinite(streak) || streak <= 0 || streak % STREAK_MILESTONE !== 0) return BASE_REWARD
  const pool = REWARD_POOL.filter((item) => item.kind !== lastKind)
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)))
  return pool[index]
}

/** 首页每个单元道路两侧展示的 3 个载具，按单元序号循环轮换 */
export function decorForUnit(unitIndex: number): RewardDef[] {
  const safe = Number.isFinite(unitIndex) ? Math.abs(Math.trunc(unitIndex)) : 0
  return Array.from({ length: 3 }, (_, i) => REWARD_POOL[(safe + i) % REWARD_POOL.length])
}
