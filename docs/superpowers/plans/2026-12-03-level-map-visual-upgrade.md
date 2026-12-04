# 主页关卡地图视觉升级 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 主页每个关卡节点显示与内容相关的生动图标，节点跟随单元主色，未解锁仍可见图标并带小锁徽章。

**Architecture:** 图标通过 `units.json` 的 `icon` 字段数据驱动，`LevelNode` 统一渲染图片或短文本并消费单元色；`HomeView` 负责把单元图标和颜色传给子组件。全程复用 `public/emoji/` 现有素材，不改答题与进度逻辑。

**Tech Stack:** Vue 3 `<script setup lang="ts">`、Vitest + @vue/test-utils、CSS color-mix（带纯色回落）。

## Global Constraints

- UI 文案、代码注释、commit message 全部中文
- iPad 横屏：点击区不小于 80px，不依赖 hover
- 不新增网络素材；只使用 `public/emoji/` 已有文件
- 不修改朗读、进度、解锁链、答题页
- `docs/` 目录禁止提交 git
- 每个任务结束 `npm test` 必须全绿，单独 commit
- 文案固定：关卡结束语等现有文案不改

---

## 文件结构

| 文件 | 职责 |
|---|---|
| `src/types/content.ts` | 为 `Level` 增加必填 `icon`，为 `Unit` 增加可选 `icon` |
| `src/content/units.json` | 填充单元与关卡图标数据 |
| `src/components/LevelNode.vue` | 渲染图标、单元色 3D 节点、锁/对勾/星星徽章 |
| `src/views/HomeView.vue` | 单元头部图标徽章，向节点传 `icon` 与 `unitColor` |
| `tests/content.test.ts` | 校验图标必填与本地文件存在 |
| `tests/levelnode.test.ts` | 节点图标与三种状态渲染 |
| `tests/homeview.test.ts` | 主页单元徽章与节点接线 |

---

### Task 1: 图标数据与类型

**Files:**
- Modify: `src/types/content.ts:36-51`
- Modify: `src/content/units.json`
- Test: `tests/content.test.ts`（追加 describe）

**Interfaces:**
- Produces: `Level.icon: string`（必填，`/emoji/*.svg` 或最多 2 字符短文本）；`Unit.icon?: string`（planned 单元可省略）

- [x] **Step 1: 追加失败测试**

在 `tests/content.test.ts` 末尾追加：

```ts
describe('单元与关卡图标', () => {
  it('active 单元都有本地图标文件', () => {
    units.filter((u) => u.status === 'active').forEach((u) => {
      expect(u.icon, `单元 ${u.id} 缺少 icon`).toBeTruthy()
      expect(u.icon!.startsWith('/emoji/')).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', u.icon!)), `缺少图标 ${u.icon}`).toBe(true)
    })
  })

  it('每个关卡都有图标，图片图标文件必须存在', () => {
    units.flatMap((u) => u.levels).forEach((level) => {
      expect(level.icon, `关卡 ${level.id} 缺少 icon`).toBeTruthy()
      if (level.icon.startsWith('/emoji/')) {
        expect(existsSync(join(process.cwd(), 'public', level.icon)), `缺少图标 ${level.icon}`).toBe(true)
      } else {
        // 文本图标只允许短标记（如 A、Aa），避免把整句标题塞进圆钮
        expect(level.icon.length).toBeLessThanOrEqual(2)
      }
    })
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/content.test.ts`
Expected: FAIL，提示 `单元 u1 缺少 icon` 或 `关卡 u1l1 缺少 icon`

- [x] **Step 3: 更新类型**

`src/types/content.ts` 中 `Level` 与 `Unit` 改为：

```ts
export interface Level {
  id: string
  title: string
  /** 关卡图标：/emoji/xxx.svg 本地图片，或 "A"、"Aa" 这类最多 2 字符的短文本 */
  icon: string
  questions: Question[]
}

export interface Unit {
  id: string
  title: string
  subtitle: string
  color: string
  /** 单元头部图标，规则同 Level.icon；planned 单元可省略 */
  icon?: string
  status: UnitStatus
  levels: Level[]
}
```

- [x] **Step 4: 填充 units.json 图标**

在每个 `title` 字段后插入 `icon`。两个单元头部分别为：

```json
{ "id": "u1", "title": "字母乐园", "icon": "/emoji/abc.svg", ... }
{ "id": "u2", "title": "单词主题乐园", "icon": "/emoji/cat.svg", ... }
```

关卡图标逐一按下表填入（值必须完全一致）：

| 关卡 id | icon |
|---|---|
| u1l1 | `A` |
| u1l2 | `F` |
| u1l3 | `K` |
| u1l4 | `P` |
| u1l5 | `U` |
| u1l6 | `Aa` |
| u1l7 | `/emoji/trophy.svg` |
| u2l1 | `/emoji/cat.svg` |
| u2l2 | `/emoji/monkey.svg` |
| u2l3 | `/emoji/apple.svg` |
| u2l4 | `/emoji/blue.svg` |
| u2l5 | `/emoji/one.svg` |
| u2l6 | `/emoji/eye.svg` |
| u2l7 | `/emoji/baby.svg` |
| u2l8 | `/emoji/trophy.svg` |

示例（u1l1、u2l3）：

```json
{ "id": "u1l1", "title": "A – E", "icon": "A", "questions": [ ... ] },
{ "id": "u2l3", "title": "水果", "icon": "/emoji/apple.svg", "questions": [ ... ] }
```

- [x] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/content.test.ts`
Expected: PASS，全部用例通过

- [x] **Step 6: 提交**

```bash
git add src/types/content.ts src/content/units.json tests/content.test.ts
git commit -m "feat(content): 为单元和关卡补充图标字段"
```

---

### Task 2: LevelNode 图标与单元配色

**Files:**
- Modify: `src/components/LevelNode.vue`（整体替换 script/template/style）
- Test: `tests/levelnode.test.ts`（新建）

**Interfaces:**
- Consumes: `Level.icon`、`Unit.color`
- Produces: `LevelNode` props `{ levelId: string; title: string; icon: string; unitColor: string; stars: number; unlocked: boolean }`，事件 `open: [levelId: string]`

- [x] **Step 1: 写失败测试**

新建 `tests/levelnode.test.ts`：

```ts
import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import LevelNode from '../src/components/LevelNode.vue'

const base = {
  levelId: 'u1l1',
  title: 'A – E',
  icon: 'A',
  unitColor: '#FFC93C',
  stars: 0,
  unlocked: true,
}

afterEach(() => {
  vi.useRealTimers()
})

describe('LevelNode 图标与状态', () => {
  it('文本图标渲染为最多 2 个字符的大字', () => {
    const w = mount(LevelNode, { props: { ...base, icon: 'Abc' } })
    expect(w.find('.node-text').text()).toBe('Ab')
    expect(w.find('img').exists()).toBe(false)
  })

  it('图片图标渲染 img 且 alt 为空（标题已提供语义）', () => {
    const w = mount(LevelNode, { props: { ...base, icon: '/emoji/cat.svg' } })
    const img = w.find('img')
    expect(img.attributes('src')).toBe('/emoji/cat.svg')
    expect(img.attributes('alt')).toBe('')
  })

  it('未解锁时图标仍显示，并带小锁徽章', () => {
    const w = mount(LevelNode, { props: { ...base, unlocked: false } })
    expect(w.find('.node-icon').exists()).toBe(true)
    expect(w.find('.lock-badge').exists()).toBe(true)
    expect(w.find('.node').classes()).toContain('locked')
  })

  it('已通关显示对勾徽章与对应星数', () => {
    const w = mount(LevelNode, { props: { ...base, stars: 2 } })
    expect(w.find('.tick-badge').exists()).toBe(true)
    expect(w.findAll('.badge-star.on')).toHaveLength(2)
    expect(w.find('.lock-badge').exists()).toBe(false)
  })

  it('节点写入单元色 CSS 变量', () => {
    const w = mount(LevelNode, { props: base })
    expect(w.find('.node').attributes('style')).toContain('--unit')
  })

  it('解锁关卡点击发出 open，锁定关卡不发出并轻晃后复位', async () => {
    vi.useFakeTimers()
    const unlocked = mount(LevelNode, { props: base })
    await unlocked.find('.node').trigger('click')
    expect(unlocked.emitted('open')).toEqual([['u1l1']])

    const locked = mount(LevelNode, { props: { ...base, unlocked: false } })
    await locked.find('.node').trigger('click')
    expect(locked.emitted('open')).toBeUndefined()
    expect(locked.find('.node').classes()).toContain('shake')
    vi.advanceTimersByTime(500)
    await locked.vm.$nextTick()
    expect(locked.find('.node').classes()).not.toContain('shake')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/levelnode.test.ts`
Expected: FAIL，`Cannot read properties of undefined` 或找不到 `.node-text`

- [x] **Step 3: 实现 LevelNode**

`src/components/LevelNode.vue` 完整内容：

```vue
<script setup lang="ts">
import { computed, shallowRef } from 'vue'

/**
 * 关卡地图节点：单元色 3D 糖果钮，中间显示关卡图标。
 * 未解锁时图标灰调并带小锁徽章；已通关显示对勾与星数。
 */
const props = defineProps<{
  levelId: string
  title: string
  /** /emoji/*.svg 本地图片，或 "A"、"Aa" 这类短文本 */
  icon: string
  /** 所属单元主色，驱动节点渐变与光圈 */
  unitColor: string
  stars: number
  unlocked: boolean
}>()
const emit = defineEmits<{ open: [levelId: string] }>()
const shaking = shallowRef(false)

/** 以 / 开头视为图片路径，其余按短文本图标渲染 */
const isImageIcon = computed(() => props.icon.startsWith('/'))
const iconText = computed(() => props.icon.slice(0, 2))

/**
 * 浅色单元底下白色文字对比度不足，改用深色字。
 * 用 sRGB 感知亮度判断，阈值 186 覆盖黄色、浅绿等主色。
 */
const iconInk = computed(() => (isLightColor(props.unitColor) ? '#3c3c3c' : '#ffffff'))

function isLightColor(hex: string): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!match) return false
  const value = Number.parseInt(match[1], 16)
  const r = (value >> 16) & 0xff
  const g = (value >> 8) & 0xff
  const b = value & 0xff
  return 0.299 * r + 0.587 * g + 0.114 * b > 186
}

function tap(): void {
  if (props.unlocked) {
    emit('open', props.levelId)
    return
  }
  // 锁定节点轻晃提示，不出现文字说教
  shaking.value = true
  window.setTimeout(() => { shaking.value = false }, 450)
}
</script>

<template>
  <div class="node-wrap">
    <button
      class="node"
      :class="{ done: stars > 0, locked: !unlocked, next: unlocked && stars === 0, shake: shaking }"
      :style="{ '--unit': unitColor, '--icon-ink': iconInk }"
      :aria-label="unlocked ? title : `${title}（未解锁）`"
      @click="tap"
    >
      <span class="node-icon" :class="{ 'image-icon': isImageIcon }">
        <img v-if="isImageIcon" class="node-img" :src="icon" alt="" draggable="false" />
        <span v-else class="node-text" aria-hidden="true">{{ iconText }}</span>
      </span>
      <span v-if="!unlocked" class="corner-badge lock-badge" aria-hidden="true">
        <svg class="lock-ico" viewBox="0 0 24 24">
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <rect x="5.5" y="10" width="13" height="9.5" rx="3" fill="currentColor" />
        </svg>
      </span>
      <span v-else-if="stars > 0" class="corner-badge tick-badge" aria-hidden="true">
        <svg class="tick-ico" viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <span v-if="stars > 0" class="badge" :aria-label="`${stars} 星`">
        <svg
          v-for="s in 3"
          :key="s"
          class="badge-star"
          :class="{ on: s <= stars }"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            d="M12 2.2l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.3 6.1 20.4l1.2-6.6L2.4 9.2l6.7-.9z"
            fill="currentColor"
          />
        </svg>
      </span>
    </button>
    <span class="node-title">{{ title }}</span>
  </div>
</template>

<style scoped>
.node-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  position: relative;
  z-index: 1;
}
.node {
  /* 单元色由 HomeView 传入；缺省回落到主色，保证组件单独挂载也能渲染 */
  --unit: var(--primary);
  --icon-ink: #ffffff;
  position: relative;
  width: var(--node);
  height: var(--node);
  border: none;
  border-radius: 50%;
  /* 底部加深、顶部提亮形成糖果感；旧内核不支持 color-mix 时退回单元纯色 */
  background: var(--unit);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--unit) 55%, #ffffff) 0%,
    var(--unit) 58%,
    color-mix(in srgb, var(--unit) 76%, #000000) 100%
  );
  color: var(--icon-ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow:
    0 7px 0 color-mix(in srgb, var(--unit) 70%, #000000),
    inset 0 3px 0 rgba(255, 255, 255, 0.45),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.node:focus-visible { outline: 4px solid var(--blue); outline-offset: 4px; }
.node:active {
  transform: translateY(5px);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--unit) 70%, #000000),
    inset 0 3px 0 rgba(255, 255, 255, 0.45),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
}
/* 图片图标垫白色内圈，彩色 Twemoji 与单元色不打架 */
.node-icon {
  width: 66%;
  height: 66%;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.node-icon.image-icon {
  background: rgba(255, 255, 255, 0.94);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.07);
}
.node-img { width: 74%; height: 74%; object-fit: contain; }
.node-text {
  font-size: calc(var(--node) * 0.34);
  font-weight: 900;
  letter-spacing: -1px;
  line-height: 1;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
}
/* 未解锁：节点灰调，图标仍可见 */
.node.locked {
  background: linear-gradient(180deg, #f6f6f6 0%, #e7e7e7 100%);
  color: #9d9d9d;
  box-shadow: 0 7px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.8);
}
.node.locked:active { box-shadow: 0 2px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.8); }
.node.locked .node-icon { filter: grayscale(1); opacity: 0.5; }
.node.locked .node-text { text-shadow: none; }
/* 当前可玩关卡：向外扩散的呼吸光圈，引导孩子点下一关 */
.node.next::after {
  content: '';
  position: absolute;
  inset: -9px;
  border-radius: 50%;
  border: 4px solid var(--unit);
  animation: node-pulse 1.9s ease-out infinite;
  pointer-events: none;
}
@keyframes node-pulse {
  0% { transform: scale(0.9); opacity: 0.6; }
  70% { transform: scale(1.22); opacity: 0; }
  100% { transform: scale(1.22); opacity: 0; }
}
/* 角标：未解锁小锁 / 通关对勾 */
.corner-badge {
  position: absolute;
  display: grid;
  place-items: center;
  width: calc(var(--node) * 0.3);
  height: calc(var(--node) * 0.3);
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--border);
  box-shadow: 0 2px 0 var(--border);
}
.lock-badge {
  top: calc(var(--node) * -0.06);
  right: calc(var(--node) * -0.06);
  color: #a3a3a3;
}
.tick-badge {
  right: calc(var(--node) * -0.02);
  bottom: calc(var(--node) * -0.04);
  background: var(--primary);
  border-color: var(--primary-dark);
  color: #ffffff;
  box-shadow: 0 2px 0 var(--primary-dark);
}
.lock-ico { width: 56%; height: 56%; }
.tick-ico { width: 62%; height: 62%; }
/* 星数徽章：三颗小星星，未获得的留灰 */
.badge {
  position: absolute;
  top: -13px;
  right: -16px;
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 4px 8px;
  border-radius: 999px;
  background: var(--surface);
  border: 2px solid var(--border);
  box-shadow: 0 3px 0 var(--border);
}
.badge-star { width: 15px; height: 15px; color: #dedede; }
.badge-star.on { color: var(--yellow); }
.node-title {
  margin-top: 2px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
  font-size: calc(var(--node) * 0.2);
  font-weight: 800;
  color: var(--ink-soft);
  white-space: nowrap;
}
/* 锁定关卡标题同步淡化，但保持可读 */
.node.locked + .node-title {
  color: #a8a8a8;
  background: rgba(255, 255, 255, 0.6);
}
</style>
```

- [x] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/levelnode.test.ts`
Expected: PASS，6 个用例通过

- [x] **Step 5: 跑全量测试**

Run: `npm test`
Expected: 全部通过，无回归

- [x] **Step 6: 提交**

```bash
git add src/components/LevelNode.vue tests/levelnode.test.ts
git commit -m "feat(levelnode): 关卡节点支持图标与单元配色"
```

---

### Task 3: 主页单元徽章与节点接线

**Files:**
- Modify: `src/views/HomeView.vue`
- Test: `tests/homeview.test.ts`（新建）

**Interfaces:**
- Consumes: `Level.icon`、`Unit.icon`、`Unit.color`、`LevelNode` 新 props
- Produces: 无（叶子页面）

- [x] **Step 1: 写失败测试**

新建 `tests/homeview.test.ts`：

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import HomeView from '../src/views/HomeView.vue'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: HomeView },
      { path: '/level/:id', component: { template: '<div />' } },
      { path: '/settings', component: { template: '<div />' } },
    ],
  })
}

describe('主页关卡地图', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('单元头部显示本地图标，关卡节点显示图标与单元色', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(HomeView, { global: { plugins: [router] } })

    const badges = w.findAll('.unit-badge img')
    expect(badges.map((b) => b.attributes('src'))).toEqual(['/emoji/abc.svg', '/emoji/cat.svg'])
    expect(badges[0].attributes('alt')).toBe('')

    const firstNode = w.find('.node')
    expect(firstNode.find('.node-text').text()).toBe('A')
    expect(firstNode.attributes('style')).toContain('--unit')

    const animalNode = w.find('.node[aria-label="动物 1"]')
    expect(animalNode.find('img').attributes('src')).toBe('/emoji/cat.svg')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/homeview.test.ts`
Expected: FAIL，找不到 `.unit-badge` 或 `.node-text`

- [x] **Step 3: 改 HomeView script**

在 `open()` 后加入：

```ts
/** 图标以 / 开头视为本地图片，其余按短文本渲染 */
function iconIsImage(icon?: string): boolean {
  return !!icon && icon.startsWith('/')
}
```

- [x] **Step 4: 改单元头部模板**

把 `.unit-head` 里的 `<span class="unit-dot">` 替换为：

```vue
<span v-if="unit.icon" class="unit-badge" :style="{ '--unit': unit.color }">
  <img
    v-if="iconIsImage(unit.icon)"
    class="unit-badge-img"
    :src="unit.icon"
    alt=""
    draggable="false"
  />
  <span v-else class="unit-badge-text" aria-hidden="true">{{ unit.icon.slice(0, 2) }}</span>
</span>
<span v-else class="unit-dot" :style="{ background: unit.color }"></span>
```

- [x] **Step 5: 给 LevelNode 传入新 props**

```vue
<LevelNode
  v-for="(lvl, i) in unit.levels"
  :key="lvl.id"
  class="slot"
  :style="{ '--x': nodeX(i), '--p': nodeTop(i, unit.levels.length) }"
  :level-id="lvl.id"
  :title="lvl.title"
  :icon="lvl.icon"
  :unit-color="unit.color"
  :stars="progress.getStars(lvl.id)"
  :unlocked="progress.isUnlocked(lvl.id)"
  @open="open"
/>
```

- [x] **Step 6: 加单元徽章样式**

把现有 `.unit-dot` 注释与规则替换为：

```css
/* 单元标记：有图标时用彩色徽章 + 白色内圈，planned 单元保留色点 */
.unit-badge {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--unit);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--unit) 62%, #ffffff) 0%,
    var(--unit) 100%
  );
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14), 0 3px 0 rgba(0, 0, 0, 0.08);
}
.unit-badge-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.94);
  border-radius: 50%;
  padding: 2px;
}
.unit-badge-text { font-size: 24px; font-weight: 900; color: #ffffff; }
.unit-dot {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  flex: none;
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14), 0 3px 0 rgba(0, 0, 0, 0.08);
}
```

- [x] **Step 7: 运行测试确认通过**

Run: `npx vitest run tests/homeview.test.ts`
Expected: PASS

- [x] **Step 8: 全量测试与构建**

Run: `npm test`
Expected: 全部通过

Run: `npm run build`
Expected: 构建成功，产出 `dist/`

- [x] **Step 9: 手动验收**

Run: `npm run dev`，浏览器打开 `http://localhost:26121`

检查：
1. u1 单元头部显示字母图标，u2 显示猫图标
2. u1 节点为黄色系，u2 节点为绿色系
3. 第一关全彩 + 呼吸光圈；后续关卡灰调图标 + 小锁
4. 通关一关后返回主页，出现对勾与星星
5. 窗口缩到手机宽度，节点与徽章不重叠、不溢出

- [x] **Step 10: 提交**

```bash
git add src/views/HomeView.vue tests/homeview.test.ts
git commit -m "feat(home): 主页单元卡片展示图标并传入节点配色"
```

---

## 自查记录

- 规格覆盖：图标字段（Task 1）、节点三态与单元色（Task 2）、单元徽章与接线（Task 3）、测试与构建（各任务 + Task 3）
- 类型一致：`Level.icon` 必填、`Unit.icon` 可选；`LevelNode` 使用 `icon` 与 `unitColor` 两个新 props
- 无占位符：所有步骤含完整代码或精确数据表
