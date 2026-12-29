# 闯关激励动画与首页装饰实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 答对后播放闪电/载具成功动画并在动画结束前锁定「继续」，连对 3 题触发大动画；首页字母节点卡通化并在道路两侧加入循环漂浮的载具装饰。

**Architecture:** `src/utils/celebration.ts` 统一维护奖励池、连对里程碑与随机抽取纯函数；`RewardBurst.vue` 只负责播放动画并在结束（`animationend` 或兜底定时器/减少动态）时 `emit('done')`；`LevelView` 管连对计数与「继续」锁定；`HomeView` 用同一奖励池生成单元两侧装饰；`LevelNode` 仅改样式。

**Tech Stack:** Vue 3 `<script setup lang="ts">` + CSS 动画 + 本地 SVG（无新依赖）。

## Global Constraints

- 中文 UI 文案、中文注释与 commit message；commit 格式 `type(scope): 中文摘要`；一个 commit 只讲一个主题。
- iPad 横屏，无 hover 依赖，点击区 ≥ 80px；答错不扣分、不出现惩罚性文案。
- 运行时不得依赖网络图片；新增素材放 `public/emoji/` 并在 `public/credits.html` 署名（自绘素材注明 CC0）。
- `npm test` 全绿才算完成；新增逻辑必须有单测。
- 设计文档与计划不进 Git 提交（全局规则）；仅提交 `src/`、`tests/`、`public/` 等实现文件。
- 只在用户要求时 push；本计划不 push。
- 系统开启 `prefers-reduced-motion: reduce` 时动画静止/立即完成，按钮不得卡死。

---

### Task 1: 奖励池、里程碑与抽取纯函数

**Files:**
- Modify: `src/utils/celebration.ts`
- Test: `tests/celebration.test.ts`

**Interfaces:**
- Produces:
  - `type RewardKind = 'lightning' | 'helicopter' | 'carrier' | 'tank' | 'ship' | 'rocket' | 'plane' | 'train' | 'car' | 'truck'`
  - `interface RewardDef { kind: RewardKind; src: string; label: string }`
  - `BASE_REWARD: RewardDef`（闪电，`src: '/emoji/lightning.svg'`）
  - `REWARD_POOL: readonly RewardDef[]`（9 个载具，顺序：helicopter、carrier、tank、ship、rocket、plane、train、car、truck）
  - `BASE_REWARD_MS = 900`、`BIG_REWARD_MS = 1600`
  - `STREAK_MILESTONE = 3`
  - `pickReward(streak: number, lastKind?: RewardKind | null, random?: () => number): RewardDef`
  - `decorForUnit(unitIndex: number): RewardDef[]`（返回 3 个载具，按单元轮换）

- [x] **Step 1: 写失败测试**

在 `tests/celebration.test.ts` 追加：

```ts
import { pickReward, decorForUnit, BASE_REWARD, REWARD_POOL } from '../src/utils/celebration'

describe('闯关奖励动画规则', () => {
  it('非 3 的倍数连对只返回基础闪电', () => {
    expect(pickReward(0)).toEqual(BASE_REWARD)
    expect(pickReward(1)).toEqual(BASE_REWARD)
    expect(pickReward(2)).toEqual(BASE_REWARD)
    expect(pickReward(4)).toEqual(BASE_REWARD)
    expect(pickReward(Number.NaN)).toEqual(BASE_REWARD)
  })

  it('连对满 3 题返回载具池中的奖励', () => {
    for (const streak of [3, 6, 9]) {
      const reward = pickReward(streak, null, () => 0)
      expect(REWARD_POOL).toContain(reward)
      expect(reward.kind).not.toBe('lightning')
    }
  })

  it('随机抽取不返回上一次的载具，random 边界安全', () => {
    const first = REWARD_POOL[0]
    for (const r of [0, 0.5, 0.999, 1, -1]) {
      const reward = pickReward(3, first.kind, () => r)
      expect(reward.kind).not.toBe(first.kind)
    }
    expect(pickReward(3, null, () => 0)).toBe(REWARD_POOL[0])
    expect(pickReward(3, null, () => 1)).toBe(REWARD_POOL[REWARD_POOL.length - 1])
  })

  it('每个单元道路两侧取 3 个载具并按单元轮换', () => {
    const first = decorForUnit(0).map((r) => r.kind)
    expect(first).toEqual(['helicopter', 'carrier', 'tank'])
    expect(decorForUnit(1).map((r) => r.kind)).toEqual(['carrier', 'tank', 'ship'])
    expect(decorForUnit(8).map((r) => r.kind)).toEqual(['car', 'truck', 'helicopter'])
    expect(decorForUnit(-1).map((r) => r.kind)).toEqual(decorForUnit(1).map((r) => r.kind))
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/celebration.test.ts`
Expected: FAIL，提示 `pickReward` / `decorForUnit` 未导出。

- [x] **Step 3: 实现纯函数**

修改 `src/utils/celebration.ts` 为：

```ts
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
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/celebration.test.ts`
Expected: PASS（全部用例）。

- [x] **Step 5: 提交**

```powershell
git add src/utils/celebration.ts tests/celebration.test.ts
git commit -m "feat(celebration): 新增闯关奖励池与连对里程碑规则"
```

---

### Task 2: 本地缺少的卡通素材（闪电 / 航母 / 坦克）

**Files:**
- Create: `public/emoji/lightning.svg`
- Create: `public/emoji/tank.svg`
- Create: `public/emoji/carrier.svg`
- Modify: `public/credits.html`
- Test: `tests/reward-assets.test.ts`

- [x] **Step 1: 写失败的素材存在性测试**

创建 `tests/reward-assets.test.ts`：

```ts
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
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/reward-assets.test.ts`
Expected: FAIL，`carrier`、`tank`、`lightning` 缺少素材。

- [x] **Step 3: 创建三个本地 SVG**

`public/emoji/lightning.svg`：

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
  <path d="M21.2 2.5 7.8 20.1c-.6.8-.1 1.9.9 1.9h6.5l-2.1 10.2c-.2 1.1 1.2 1.7 1.9.8L29 15.4c.6-.8.1-1.9-.9-1.9h-6.6l2.3-9.8c.3-1.1-1.2-1.8-1.9-.9z" fill="#ffc800" stroke="#e6a800" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M19.2 6.4 11.7 16.2h4.4l-1.1 6.5c-.1.5.5.8.8.4l6.5-8.7c.3-.4 0-1-.5-1h-4.2l1.1-6.4c.1-.5-.5-.8-.8-.4z" fill="#fff3b0" opacity=".85"/>
</svg>
```

`public/emoji/tank.svg`：

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
  <rect x="3" y="22" width="30" height="10" rx="5" fill="#3f5d2a"/>
  <circle cx="9" cy="27" r="3.1" fill="#c7d6b5" stroke="#2c421d" stroke-width="1.2"/>
  <circle cx="18" cy="27" r="3.1" fill="#c7d6b5" stroke="#2c421d" stroke-width="1.2"/>
  <circle cx="27" cy="27" r="3.1" fill="#c7d6b5" stroke="#2c421d" stroke-width="1.2"/>
  <path d="M6 22 9.5 14.5h17L30 22z" fill="#7fb241" stroke="#3d5e1e" stroke-width="1.4" stroke-linejoin="round"/>
  <rect x="13" y="9.2" width="11" height="5.8" rx="2.2" fill="#93c757" stroke="#3d5e1e" stroke-width="1.4"/>
  <rect x="23" y="11" width="11" height="2.6" rx="1.3" fill="#5d7f31" stroke="#3d5e1e" stroke-width="1.2"/>
  <circle cx="17" cy="12.1" r="1.3" fill="#fff" opacity=".65"/>
  <path d="M8 17.5h18" stroke="#d7efb4" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
</svg>
```

`public/emoji/carrier.svg`：

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
  <path d="M2.5 21.5h31l-2.8 6.2c-.7 1.5-2 2.3-3.6 2.3H9.2c-1.6 0-2.9-.8-3.6-2.3L2.5 21.5z" fill="#7d8d9d" stroke="#41505e" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M4 17.8h28v3.7H4z" fill="#aebccb" stroke="#41505e" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M7 19.6h19" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3 2.4"/>
  <rect x="23.5" y="10.5" width="6.5" height="7.3" rx="1.4" fill="#dfe7ee" stroke="#41505e" stroke-width="1.4"/>
  <path d="M26.8 7.6v2.9" stroke="#41505e" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="26.8" cy="7.2" r="1.2" fill="#ffc800" stroke="#41505e" stroke-width="1"/>
  <rect x="7" y="12.5" width="4.5" height="3.2" rx="1" fill="#ffc800" stroke="#41505e" stroke-width="1"/>
  <path d="M2 30.5c3 1.6 6 1.6 9 0s6-1.6 9 0 6 1.6 9 0 6-1.6 9 0" fill="none" stroke="#8fd3ff" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
</svg>
```

- [x] **Step 4: 署名新素材**

在 `public/credits.html` 的 `<p>Copyright...</p>` 后追加：

```html
  <p>新增的闪电、航母、坦克卡通图标为项目自绘，采用 <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a> 公共领域贡献。</p>
```

- [x] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/reward-assets.test.ts`
Expected: PASS。

- [x] **Step 6: 提交**

```powershell
git add public/emoji/lightning.svg public/emoji/tank.svg public/emoji/carrier.svg public/credits.html tests/reward-assets.test.ts
git commit -m "feat(assets): 新增闪电航母坦克本地卡通图标"
```

---

### Task 3: RewardBurst 成功动画组件

**Files:**
- Create: `src/components/RewardBurst.vue`
- Test: `tests/rewardburst.test.ts`

**Interfaces:**
- Consumes: `BASE_REWARD_MS`、`BIG_REWARD_MS`、`RewardDef`、`assetURL`
- Produces: `<RewardBurst :reward="RewardDef" @done="fn" />`，根元素 class `.reward-burst`；基础闪电 `lightning`，载具 `big` + 载具 kind 类；动画结束（`animationend` / 兜底定时器 / reduced-motion）触发一次 `done`。

- [x] **Step 1: 写失败的组件测试**

创建 `tests/rewardburst.test.ts`：

```ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import RewardBurst from '../src/components/RewardBurst.vue'
import { BASE_REWARD, REWARD_POOL } from '../src/utils/celebration'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('RewardBurst 成功动画', () => {
  it('基础闪电模式渲染闪电图标与闪烁光效', () => {
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    const root = w.find('.reward-burst')
    expect(root.classes()).toContain('lightning')
    expect(root.classes()).not.toContain('big')
    expect(root.find('img').attributes('src')).toBe('/emoji/lightning.svg')
    expect(root.find('.flash-ring').exists()).toBe(true)
  })

  it('载具大动画渲染对应载具图标与速度线', () => {
    const reward = REWARD_POOL[0]
    const w = mount(RewardBurst, { props: { reward } })
    const root = w.find('.reward-burst')
    expect(root.classes()).toContain('big')
    expect(root.classes()).toContain(reward.kind)
    expect(root.find('img').attributes('src')).toBe(reward.src)
    expect(root.findAll('.speed-lines i').length).toBeGreaterThan(0)
  })

  it('根元素动画结束时通知 done，重复事件只通知一次', async () => {
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    await w.find('.reward-burst').trigger('animationend')
    await w.find('.reward-burst').trigger('animationend')
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('动画被跳过时兜底定时器仍解锁', async () => {
    vi.useFakeTimers()
    const w = mount(RewardBurst, { props: { reward: REWARD_POOL[0] } })
    vi.advanceTimersByTime(2000)
    await w.vm.$nextTick()
    expect(w.emitted('done')).toBeTruthy()
  })

  it('减少动态效果时挂载即结束', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    const w = mount(RewardBurst, { props: { reward: BASE_REWARD } })
    expect(w.emitted('done')).toBeTruthy()
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/rewardburst.test.ts`
Expected: FAIL，组件文件不存在。

- [x] **Step 3: 创建组件**

`src/components/RewardBurst.vue`：

```vue
<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { assetURL } from '../utils/asset'
import { BASE_REWARD_MS, BIG_REWARD_MS } from '../utils/celebration'
import type { RewardDef } from '../utils/celebration'

const props = defineProps<{ reward: RewardDef }>()
const emit = defineEmits<{ done: [] }>()

const isBase = computed(() => props.reward.kind === 'lightning')
const duration = computed(() => (isBase.value ? BASE_REWARD_MS : BIG_REWARD_MS))

let timer: number | undefined
let finished = false

/** 动画结束通知父组件解锁「继续」；多个结束来源只生效一次 */
function finish(): void {
  if (finished) return
  finished = true
  if (timer !== undefined) window.clearTimeout(timer)
  emit('done')
}

onMounted(() => {
  // 减少动态效果时立即结束，避免动画被关闭后按钮永远锁住
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    finish()
    return
  }
  // animationend 是主信号；兜底兜住被跳过或中断的动画
  timer = window.setTimeout(finish, duration.value + 200)
})

onUnmounted(() => {
  if (timer !== undefined) window.clearTimeout(timer)
})
</script>

<template>
  <div
    class="reward-burst"
    :class="[reward.kind, { big: !isBase }]"
    :style="{ '--reward-ms': `${duration}ms` }"
    aria-hidden="true"
    @animationend.self="finish"
  >
    <span class="burst-glow"></span>
    <span v-if="!isBase" class="speed-lines">
      <i v-for="n in 4" :key="n"></i>
    </span>
    <span v-if="isBase" class="flash-ring"></span>
    <img class="burst-icon" :src="assetURL(reward.src)" alt="" draggable="false" />
  </div>
</template>

<style scoped>
.reward-burst {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  overflow: hidden;
  pointer-events: none;
  animation: reward-root var(--reward-ms) linear both;
}
.burst-glow {
  position: absolute;
  width: min(70vw, 620px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 200, 0, 0.35), transparent 65%);
  animation: glow-pulse var(--reward-ms) ease-out both;
}
.burst-icon {
  position: relative;
  z-index: 1;
  height: auto;
  object-fit: contain;
}
.lightning .burst-icon {
  width: clamp(88px, 12vw, 150px);
  filter: drop-shadow(0 0 18px rgba(255, 200, 0, 0.6));
  animation: bolt-pop var(--reward-ms) cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.flash-ring {
  position: absolute;
  width: clamp(80px, 10vw, 140px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 5px solid rgba(255, 200, 0, 0.8);
  animation: ring-out var(--reward-ms) ease-out both;
}
.big .burst-icon {
  width: clamp(120px, 18vw, 220px);
  filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.15));
  animation: cross-screen var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.speed-lines {
  position: absolute;
  inset: 0;
}
.speed-lines i {
  position: absolute;
  top: 40%;
  left: -20%;
  width: clamp(70px, 14vw, 180px);
  height: 5px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255, 200, 0, 0.85));
  animation: line-whiz var(--reward-ms) ease-in both;
}
.speed-lines i:nth-child(2) { top: 48%; animation-delay: 80ms; }
.speed-lines i:nth-child(3) { top: 56%; animation-delay: 160ms; }
.speed-lines i:nth-child(4) { top: 64%; animation-delay: 240ms; }
@keyframes reward-root {
  0%, 78% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes glow-pulse {
  0% { transform: scale(0.4); opacity: 0; }
  35% { opacity: 1; }
  100% { transform: scale(1.15); opacity: 0; }
}
@keyframes bolt-pop {
  0% { opacity: 0; transform: scale(0.3) rotate(-18deg); }
  35% { opacity: 1; transform: scale(1.25) rotate(6deg); }
  70% { opacity: 1; transform: scale(1) rotate(0); }
  100% { opacity: 0; transform: scale(0.92); }
}
@keyframes ring-out {
  0% { transform: scale(0.5); opacity: 0.9; }
  100% { transform: scale(2.6); opacity: 0; }
}
@keyframes cross-screen {
  0% { transform: translateX(-125vw) translateY(12px) rotate(-2deg); }
  50% { transform: translateX(0) translateY(-14px) rotate(1deg); }
  100% { transform: translateX(125vw) translateY(8px) rotate(0); }
}
@keyframes line-whiz {
  0% { transform: translateX(0); opacity: 0; }
  30% { opacity: 0.9; }
  100% { transform: translateX(140vw); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .reward-burst,
  .reward-burst * { animation: none !important; }
}
</style>
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/rewardburst.test.ts`
Expected: PASS。

- [x] **Step 5: 提交**

```powershell
git add src/components/RewardBurst.vue tests/rewardburst.test.ts
git commit -m "feat(level): 新增答对闪电与载具成功动画组件"
```

---

### Task 4: LevelView 接入连对奖励与「继续」锁定

**Files:**
- Modify: `src/views/LevelView.vue`
- Test: `tests/levelview.test.ts`

**Interfaces:**
- Consumes: `pickReward`、`RewardDef`、`RewardKind`（Task 1）；`RewardBurst`（Task 3）
- Produces: 答对后 `.reward-burst` 渲染且 `.check-btn` 禁用，`animationend` 后解锁；`handleContinue()` 内部校验 `continueReady`。

- [x] **Step 1: 更新测试辅助并新增失败用例**

在 `tests/levelview.test.ts` 中：

a) 把现有 `tapBottom` 改为：

```ts
/** 结束当前奖励动画，模拟动画播完解锁「继续」 */
async function finishReward(w: Awaited<ReturnType<typeof mountLevel>>) {
  const burst = w.find('.reward-burst')
  if (burst.exists()) await burst.trigger('animationend')
  await flushPromises()
}

/** 点击底部按钮（检查 / 继续）；若有进行中的奖励动画先使其结束 */
async function tapBottom(w: Awaited<ReturnType<typeof mountLevel>>) {
  await finishReward(w)
  await w.find('.check-btn').trigger('click')
  await flushPromises()
}
```

b) 在文件末尾的 `describe('LevelView 答题流程', ...)` 内追加：

```ts
it('答对后「继续」先锁定，连点检查不会跳题，动画结束才解锁', async () => {
  const w = await mountLevel('u1l1')
  await w.findAll('.option-card').find((b) => b.text() === 'A')!.trigger('click')
  await flushPromises()
  await w.find('.check-btn').trigger('click')
  await flushPromises()

  expect(w.find('.reward-burst').exists()).toBe(true)
  expect(w.find('.reward-burst').classes()).toContain('lightning')
  expect(w.find('.check-btn').text()).toBe('继续')
  expect(w.find('.check-btn').attributes('disabled')).toBeDefined()
  expect(w.find('.check-btn').classes()).not.toContain('ready')

  // 模拟孩子立刻连点：题目不能推进
  await w.find('.check-btn').trigger('click')
  await flushPromises()
  expect(w.find('.q-counter').text()).toBe('1 / 5')

  await w.find('.reward-burst').trigger('animationend')
  await flushPromises()
  expect(w.find('.reward-burst').exists()).toBe(false)
  expect(w.find('.check-btn').attributes('disabled')).toBeUndefined()
  expect(w.find('.check-btn').classes()).toContain('ready')

  await w.find('.check-btn').trigger('click')
  await flushPromises()
  expect(w.find('.q-counter').text()).toBe('2 / 5')
})

it('连续答对第 3 题触发载具大动画', async () => {
  const w = await mountLevel('u1l1')
  const questions = content.units[0].levels[0].questions
  for (let i = 0; i < 2; i++) {
    const q = questions[i]
    if (q.type !== 'letter-pick') throw new Error('u1l1 应为字母题')
    await answerAndContinue(w, w.findAll('.option-card').find((b) => b.text() === q.answer)!)
  }
  const q3 = questions[2]
  if (q3.type !== 'letter-pick') throw new Error('u1l1 应为字母题')
  await w.findAll('.option-card').find((b) => b.text() === q3.answer)!.trigger('click')
  await flushPromises()
  await tapBottom(w)

  const burst = w.find('.reward-burst')
  expect(burst.exists()).toBe(true)
  expect(burst.classes()).not.toContain('lightning')
  expect(burst.find('img').exists()).toBe(true)
})

it('答错不播奖励动画，并把连对计数清零', async () => {
  const w = await mountLevel('u1l1')
  const questions = content.units[0].levels[0].questions
  const letter = (i: number) => {
    const q = questions[i]
    if (q.type !== 'letter-pick') throw new Error('u1l1 应为字母题')
    return q
  }

  await answerAndContinue(w, w.findAll('.option-card').find((b) => b.text() === letter(0).answer)!)
  await answerAndContinue(w, w.findAll('.option-card').find((b) => b.text() === letter(1).answer)!)

  // 第 3 题先答错：结算错误、不出现奖励动画，连对清零
  const q3 = letter(2)
  const wrong = w.findAll('.option-card').find((b) => !q3.options.includes(b.text()))!
    ?? w.findAll('.option-card').find((b) => b.text() !== q3.answer)!
  await wrong.trigger('click')
  await flushPromises()
  await tapBottom(w)
  expect(w.find('.reward-burst').exists()).toBe(false)
  await new Promise((r) => setTimeout(r, 500))

  // 重选正确，此时连对为 1，只出基础闪电
  await w.findAll('.option-card').find((b) => b.text() === q3.answer)!.trigger('click')
  await flushPromises()
  await tapBottom(w)
  expect(w.find('.reward-burst').classes()).toContain('lightning')
  await finishReward(w)
  await w.find('.check-btn').trigger('click')
  await flushPromises()

  // 第 4 题连对为 2，仍是基础闪电
  await w.findAll('.option-card').find((b) => b.text() === letter(3).answer)!.trigger('click')
  await flushPromises()
  await tapBottom(w)
  expect(w.find('.reward-burst').classes()).toContain('lightning')
  await finishReward(w)
  await w.find('.check-btn').trigger('click')
  await flushPromises()

  // 第 5 题连对为 3，触发载具大动画
  await w.findAll('.option-card').find((b) => b.text() === letter(4).answer)!.trigger('click')
  await flushPromises()
  await tapBottom(w)
  expect(w.find('.reward-burst').classes()).not.toContain('lightning')
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/levelview.test.ts`
Expected: 新用例 FAIL：`.reward-burst` 不存在 / `继续` 未禁用。

- [x] **Step 3: 修改 LevelView**

`src/views/LevelView.vue`：

1) 导入：

```ts
import RewardBurst from '../components/RewardBurst.vue'
import { pickReward } from '../utils/celebration'
import type { RewardDef, RewardKind } from '../utils/celebration'
```

2) 在 `phase` 声明后添加状态：

```ts
/** 当前连续答对次数：每满 3 次触发一次载具大动画，答错清零 */
const streak = ref(0)
/** 上一次大动画的载具，随机时避开它避免连续重复 */
const lastBigReward = ref<RewardKind | null>(null)
/** 本题正在播放的奖励动画；null 表示未播放 */
const activeReward = ref<RewardDef | null>(null)
/** 「继续」是否已解锁：等成功动画播完才允许点，防止孩子连点跳题 */
const continueReady = ref(false)
```

3) `handleCheck` 中答对分支改为：

```ts
  if (isAnswerCorrect()) {
    audio.playDing()
    phase.value = 'correct'
    streak.value++
    const reward = pickReward(streak.value, lastBigReward.value)
    if (reward.kind !== 'lightning') lastBigReward.value = reward.kind
    activeReward.value = reward
    continueReady.value = false
    return
  }
  // 答错清零连对，并保持不扣分的温和反馈
  streak.value = 0
```

4) 在 `handleContinue` 前添加动画结束处理，并修改 `handleContinue` 开头与切题处：

```ts
/** 成功动画播完：移除覆盖层并解锁「继续」 */
function onRewardDone(): void {
  activeReward.value = null
  continueReady.value = true
}

/** 继续：最后一题进结算，否则切下一题并朗读题目内容；动画未完不允许继续 */
function handleContinue(): void {
  if (phase.value !== 'correct' || !continueReady.value) return
  if (index.value + 1 >= questions.length) {
    finish()
    return
  }
  index.value++
  picked.value = null
  ready.value = false
  built.value = []
  phase.value = 'answering'
  activeReward.value = null
  continueReady.value = false
  speakCurrent()
}
```

5) 模板底部 `.check-btn` 改为：

```html
        <button
          class="check-btn"
          :class="{ ready: phase === 'correct' ? continueReady : canCheck }"
          :disabled="phase === 'correct' ? !continueReady : !canCheck"
          @click="phase === 'correct' ? handleContinue() : handleCheck()"
        >
          {{ phase === 'correct' ? '继续' : '检查' }}
        </button>
```

6) 在 `</div>`（`.answer-bar` 闭合后、`.level-page` 闭合前）加入：

```html
    <RewardBurst v-if="activeReward" :reward="activeReward" @done="onRewardDone" />
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/levelview.test.ts`
Expected: PASS（所有旧用例因 `tapBottom` 自动结束动画而继续通过，新用例通过）。

- [x] **Step 5: 提交**

```powershell
git add src/views/LevelView.vue tests/levelview.test.ts
git commit -m "feat(level): 答对锁定继续按钮并接入连对载具奖励"
```

---

### Task 5: 首页道路两侧载具装饰

**Files:**
- Modify: `src/views/HomeView.vue`
- Test: `tests/homeview.test.ts`

- [x] **Step 1: 写失败测试**

在 `tests/homeview.test.ts` 追加（复用 `makeRouter`）：

```ts
it('每个单元道路两侧渲染 3 个循环载具装饰且不拦截点击', async () => {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const w = mount(HomeView, { global: { plugins: [router] } })

  const paths = w.findAll('.node-path')
  expect(paths.length).toBeGreaterThan(1)
  for (const path of paths) {
    const decor = path.findAll('.path-decor')
    expect(decor).toHaveLength(3)
    for (const item of decor) {
      expect(item.attributes('aria-hidden')).toBe('true')
      expect(item.find('img').exists()).toBe(true)
    }
  }
  const first = paths[0].findAll('.path-decor img').map((i) => i.attributes('src'))
  const second = paths[1].findAll('.path-decor img').map((i) => i.attributes('src'))
  expect(first).not.toEqual(second)
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/homeview.test.ts`
Expected: FAIL，`.path-decor` 不存在。

- [x] **Step 3: 实现装饰**

`src/views/HomeView.vue`：

1) 导入：

```ts
import { decorForUnit } from '../utils/celebration'
```

2) `v-for` 改为带序号，并在 `.node-path` 内、`<svg class="trail">` 之前加入装饰：

```html
      v-for="(unit, unitIndex) in units"
```

```html
        <span
          v-for="(decor, decorIndex) in decorForUnit(unitIndex)"
          :key="decor.kind"
          class="path-decor"
          :class="[`slot-${decorIndex}`, decor.kind]"
          aria-hidden="true"
        >
          <img :src="assetURL(decor.src)" alt="" draggable="false" />
        </span>
```

3) 在 `<style scoped>` 末尾（媒体查询之前）追加：

```css
/* 道路两侧载具装饰：循环漂浮，位于节点之下且不拦截点击 */
.path-decor {
  position: absolute;
  z-index: 0;
  width: clamp(40px, 5vw, 64px);
  height: clamp(40px, 5vw, 64px);
  pointer-events: none;
  opacity: 0.9;
  animation: decor-float 4.2s ease-in-out infinite;
}
.path-decor img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.path-decor.slot-1 { animation-delay: -1.4s; }
.path-decor.slot-2 { animation-delay: -2.6s; }
.path-decor.slot-0 { left: 2%; top: 14%; }
.path-decor.slot-1 { right: 3%; top: 44%; }
.path-decor.slot-2 { left: 4%; bottom: 10%; }
@keyframes decor-float {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-10px) rotate(3deg); }
}
@media (prefers-reduced-motion: reduce) {
  .path-decor { animation: none; }
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/homeview.test.ts`
Expected: PASS。

- [x] **Step 5: 提交**

```powershell
git add src/views/HomeView.vue tests/homeview.test.ts
git commit -m "feat(home): 闯关道路两侧新增循环载具装饰"
```

---

### Task 6: 首页关卡节点卡通字母图标

**Files:**
- Modify: `src/components/LevelNode.vue`
- Test: `tests/levelnode.test.ts`

- [x] **Step 1: 写失败测试**

在 `tests/levelnode.test.ts` 追加：

```ts
it('文本图标带卡通字母色调类，不同字母有不同配色', () => {
  const a = mount(LevelNode, { props: base })
  expect(a.find('.node-text').classes()).toContain('tone-0')
  const b = mount(LevelNode, { props: { ...base, icon: 'B' } })
  expect(b.find('.node-text').classes()).toContain('tone-1')
})

it('图片图标不加卡通字母色调类', () => {
  const w = mount(LevelNode, { props: { ...base, icon: '/emoji/cat.svg' } })
  expect(w.find('.node-text').exists()).toBe(false)
  expect(w.find('.node-icon').classes()).not.toContain('tone-0')
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/levelnode.test.ts`
Expected: FAIL，`.node-text` 没有 `tone-0`。

- [x] **Step 3: 实现卡通字母样式**

`src/components/LevelNode.vue`：

1) 在 `iconText` 后添加：

```ts
/** 卡通字母配色：按首字母序号轮换 5 套颜色，同一字母始终同色 */
const letterTone = computed(() => `tone-${(props.icon.codePointAt(0) ?? 0) % 5}`)
```

2) 模板中把文本 `span` 改为：

```html
        <span
          v-else
          class="node-text"
          :class="letterTone"
          aria-hidden="true"
        >{{ iconText }}</span>
```

3) 样式区中，把 `.node-icon` 和 `.node-text` 规则替换为（保留 `.node-icon.image-icon` 与 `.node-img`）：

```css
/* 卡通字母：暖白圆贴纸打底，彩色粗体字母带高光和立体阴影 */
.node-icon:not(.image-icon) {
  background: radial-gradient(circle at 35% 28%, #ffffff 0%, #fff8dc 58%, #ffecb0 100%);
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.08), 0 3px 0 rgba(0, 0, 0, 0.12);
  transform: rotate(-5deg);
}
.node-text {
  font-family: 'Baloo 2', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: calc(var(--node) * 0.36);
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0;
  color: var(--tone, #1cb0f6);
  -webkit-text-stroke: calc(var(--node) * 0.014) #ffffff;
  paint-order: stroke fill;
  text-shadow: 0 3px 0 color-mix(in srgb, var(--tone, #1cb0f6) 55%, #000000), 0 5px 0 rgba(0, 0, 0, 0.1);
}
.node-text.tone-0 { --tone: #1cb0f6; }
.node-text.tone-1 { --tone: #ce82ff; }
.node-text.tone-2 { --tone: #58cc02; }
.node-text.tone-3 { --tone: #ff4b4b; }
.node-text.tone-4 { --tone: #ff9600; }
```

4) 锁定关卡样式追加（保留已有 `.node.locked .node-icon` 与 `.node.locked .node-text`）：

```css
.node.locked .node-icon:not(.image-icon) {
  background: linear-gradient(180deg, #f6f6f6 0%, #e7e7e7 100%);
  box-shadow: none;
  transform: none;
}
.node.locked .node-text {
  color: #9d9d9d;
  -webkit-text-stroke: 0;
  text-shadow: none;
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/levelnode.test.ts`
Expected: PASS。

- [x] **Step 5: 提交**

```powershell
git add src/components/LevelNode.vue tests/levelnode.test.ts
git commit -m "feat(home): 首页关卡节点字母改为卡通贴纸图标"
```

---

### Task 7: 约定文档与全量验证

**Files:**
- Modify: `AGENTS.md`

- [x] **Step 1: 更新 AGENTS.md 约定**

在「语音与朗读规范」前后合适位置追加一节（不提交设计/计划文件）：

```markdown
## 成功动画与首页装饰约定

- 答题成功反馈：每题答对播基础闪电（`BASE_REWARD_MS = 900ms`）；连续答对第 3、6、9…题
  （`STREAK_MILESTONE = 3`）从 `REWARD_POOL` 随机抽取载具大动画（`BIG_REWARD_MS = 1600ms`，
  避开上一次载具）；答错清零连对并重置。
- 动画结束前「继续」按钮禁用，`LevelView.handleContinue()` 也必须校验 `continueReady`，
  防止连点「检查」直接跳下一题；`prefers-reduced-motion: reduce` 时动画立即完成解锁。
- 奖励池、里程碑与首页装饰轮换统一维护在 `src/utils/celebration.ts`，不要在各组件里另写一份。
- 首页每个单元道路两侧轮换 3 个载具装饰（`.path-decor`），不拦截点击、减少动态效果时静止。
- 关卡节点文本字母用卡通字母贴纸样式（`tone-0`～`tone-4`），图片节点不受影响。
- 新增素材放 `public/emoji/` 并在 `public/credits.html` 署名。
```

- [x] **Step 2: 全量测试与构建**

Run: `npm test`
Expected: 全部测试文件通过。

Run: `npm run build`
Expected: Vite 构建成功，PWA 产出 `dist/sw.js`。

- [x] **Step 3: 检查 git 状态并提交实现改动**

```powershell
git status --short
git add AGENTS.md
git commit -m "docs(agents): 补充成功动画与首页装饰约定"
```

确认 `docs/superpowers/` 下设计与计划文件未被暂存（按全局规则不提交）。

