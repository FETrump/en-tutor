# 多形态屏幕适配 · 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 同一套代码在 iPad 横屏、iPad 竖屏、手机竖屏下都能完整玩完一关，点按区不小于 80px，无横向滚动。

**Architecture:** 在 `style.css` 建立尺寸令牌（基线 = 现有 iPad 横屏尺寸），手机档用 `@media (max-width: 599px)` 整组覆盖令牌值；选项卡网格改为 `repeat(2, minmax(0,1fr))` + `max-width` 限制，天然消除横向溢出；删除竖屏旋转遮罩，PWA 方向改为 `any`。

**Tech Stack:** Vue 3 + TypeScript + Vite 8 + Vitest 4（jsdom）

## Global Constraints

- 点按区硬下限 80px（`--tap`），任何断点不缩；例外：设置齿轮 64px（家长入口）
- 任何页面 `document.documentElement.scrollWidth <= window.innerWidth`
- UI 文案、注释全部中文
- 不改题目数据、解锁逻辑、进度存储、发音逻辑
- `docs/` 不提交；commit 格式 `type(scope): 中文摘要`
- 每个任务结束必须 `npm test` 全绿、`npm run build` 成功

---

### Task 1: 尺寸令牌与响应式网格

**Files:**
- Modify: `src/style.css`

**Interfaces:**
- Produces: CSS 变量 `--tap --page-pad --gap --opt-w --opt-h --opt-font --img-size --pair-w --pair-h --pair-font --node --speaker --page-title --title-sm --hint --h2`，供后续所有任务引用

- [x] **Step 1: 在 `:root` 增加令牌（基线值 = 现有尺寸）**

```css
  /* 布局尺寸令牌：基线为 iPad 横屏；手机档在文末媒体查询整组覆盖 */
  --tap: 80px;
  --page-pad: 24px;
  --gap: 24px;
  --opt-w: 260px;
  --opt-h: 150px;
  --opt-font: 80px;
  --img-size: 120px;
  --pair-w: 150px;
  --pair-h: 88px;
  --pair-font: 52px;
  --node: 104px;
  --speaker: 108px;
  --page-title: 42px;
  --title-sm: 38px;
  --hint: 27px;
  --h2: 30px;
```

- [x] **Step 2: `.candy-btn` 用 `var(--tap)`；`.back-btn` 72px → `var(--tap)`**

- [x] **Step 3: 选项卡与图片卡网格统一公式**

```css
.options-grid,
.image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gap);
  width: 100%;
  max-width: calc(var(--opt-w) * 2 + var(--gap));
  margin: 0 auto;
}
```

`.option-card`：`min-height: var(--opt-h)`、`min-width: 0`、`font-size: var(--opt-font)`。

- [x] **Step 4: 顶栏安全区与内边距**

```css
.page-topbar {
  padding-top: max(var(--page-pad), env(safe-area-inset-top));
  padding-left: max(calc(var(--page-pad) + 8px), env(safe-area-inset-left));
  padding-right: max(calc(var(--page-pad) + 8px), env(safe-area-inset-right));
  padding-bottom: 8px;
}
```

- [x] **Step 5: 手机档媒体查询（放在文件末尾，`prefers-reduced-motion` 之前）**

```css
@media (max-width: 599px) {
  :root {
    --page-pad: 16px;
    --gap: 14px;
    --opt-w: 160px;
    --opt-h: clamp(88px, 12vh, 120px);
    --opt-font: clamp(52px, 8vw, 64px);
    --img-size: clamp(84px, 22vw, 104px);
    --pair-w: clamp(96px, 29vw, 130px);
    --pair-h: 80px;
    --pair-font: clamp(38px, 11vw, 48px);
    --node: 88px;
    --speaker: 84px;
    --page-title: 28px;
    --title-sm: 28px;
    --hint: 20px;
    --h2: 24px;
  }
  .question-area { gap: 18px; padding-bottom: 40px; }
  .page-topbar { gap: 12px; padding-bottom: 4px; }
  .back-btn { font-size: 26px; border-radius: 14px; }
  .progress-track { height: 14px; }
  .q-counter { min-width: 62px; font-size: 20px; }
  .check { width: 36px; height: 36px; top: -10px; right: -10px; font-size: 20px; }
}
```

- [x] **Step 6: 验证**

Run: `npm test` → 63 passed；`npm run build` → 成功

- [x] **Step 7: 提交**

```bash
git add src/style.css
git commit -m "feat(layout): 新增尺寸令牌与响应式选项网格"
```

---

### Task 2: 移除竖屏旋转遮罩（TDD）

**Files:**
- Create: `tests/app.test.ts`
- Modify: `src/App.vue`、`src/style.css`

- [x] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../src/App.vue'

describe('App 壳层', () => {
  it('只渲染路由出口，不再有竖屏旋转遮罩', () => {
    const w = mount(App, { global: { stubs: { RouterView: true } } })
    expect(w.find('.rotate-tip').exists()).toBe(false)
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/app.test.ts` → FAIL（`.rotate-tip` 存在）

- [x] **Step 3: 删除 `App.vue` 中的遮罩节点**

```vue
<template>
  <router-view />
</template>
```

- [x] **Step 4: 删除 `style.css` 第 69–90 行遮罩样式与 `rotate-phone` 动画**

- [x] **Step 5: 运行测试**

Run: `npx vitest run tests/app.test.ts` → PASS

- [x] **Step 6: 提交**

```bash
git add src/App.vue src/style.css tests/app.test.ts
git commit -m "feat(app): 移除竖屏旋转遮罩"
```

---

### Task 3: 题型组件引用令牌

**Files:**
- Modify: `src/components/ImagePick.vue`、`src/components/MatchPairs.vue`、`src/components/LevelNode.vue`、`src/components/SpeakerButton.vue`

- [x] **Step 1: ImagePick**

删除 scoped 里的 `.image-grid`（已提升为全局），卡片改为：

```css
.image-card {
  min-height: calc(var(--img-size) + 50px);
  padding: clamp(10px, 2vw, 16px);
}
.image-card img { width: var(--img-size); height: var(--img-size); }
```

- [x] **Step 2: MatchPairs**

```css
.pairs-board { display: flex; align-items: stretch; justify-content: center; gap: calc(var(--gap) * 1.5); }
.pairs-col { display: flex; flex-direction: column; justify-content: center; gap: clamp(12px, 2vh, 20px); }
.pairs-divider { width: 3px; align-self: stretch; background: var(--border); border-radius: 3px; }
.pair-card { width: var(--pair-w); height: var(--pair-h); font-size: var(--pair-font); }
```

- [x] **Step 3: LevelNode**

```css
.node { width: var(--node); height: var(--node); }
.node-go { font-size: calc(var(--node) * 0.24); }
.ico { width: calc(var(--node) * 0.44); height: calc(var(--node) * 0.44); }
.ico.lock { width: calc(var(--node) * 0.35); height: calc(var(--node) * 0.35); }
.node-title { font-size: calc(var(--node) * 0.21); }
```

- [x] **Step 4: SpeakerButton**

```css
.speaker-btn { width: var(--speaker); height: var(--speaker); }
.speaker-btn svg { width: calc(var(--speaker) * 0.48); height: calc(var(--speaker) * 0.48); }
```

- [x] **Step 5: 验证**

Run: `npm test` → 全绿；`npm run build` → 成功

- [x] **Step 6: 提交**

```bash
git add src/components/ImagePick.vue src/components/MatchPairs.vue src/components/LevelNode.vue src/components/SpeakerButton.vue
git commit -m "feat(components): 题型组件改用尺寸令牌"
```

---

### Task 4: 视图层竖屏适配

**Files:**
- Modify: `src/views/HomeView.vue`、`src/views/LevelView.vue`、`src/views/ResultView.vue`、`src/views/SettingsView.vue`

- [x] **Step 1: HomeView**

- `.map-page`：`padding: 0 max(var(--page-pad), env(safe-area-inset-left)) 80px max(var(--page-pad), env(safe-area-inset-left))`（左右各自 env）
- `.map-header`：`flex-wrap: wrap`、`gap: clamp(12px, 2vw, 20px)`、`padding: clamp(16px, 3vh, 30px) 6px 22px`
- `.app-title`：`font-size: var(--page-title)`
- `.app-sub`：`font-size: clamp(16px, 2vw, 20px)`；手机档 `display: none`
- `.star-total`：`padding: clamp(6px, 1vw, 10px) clamp(14px, 2vw, 20px)`、`font-size: clamp(20px, 2.2vw, 24px)`、`gap: clamp(4px, 1vw, 8px)`
- `.star-total svg`：`width/height: clamp(20px, 2.2vw, 24px)`
- `.unit-card`：padding/margin-bottom 走 `clamp(16px, 2.5vw, 24px)` / `clamp(18px, 2.5vw, 28px)`
- `.unit-meta h2`：`var(--h2)`；`.unit-meta p`：`clamp(16px, 1.8vw, 19px)`
- `.unit-count`：`font-size: clamp(15px, 1.7vw, 18px)`、`padding: 4px 10px`
- `.node-path`：`gap: clamp(18px, 2.5vh, 26px)`、`padding-top: clamp(20px, 3vh, 30px)`
- `.planned-mask`：`padding: clamp(24px, 3vw, 34px)`、`font-size: clamp(18px, 2vw, 22px)`

- [x] **Step 2: LevelView**

- `.prompt-card`：`gap: clamp(14px, 2vw, 22px)`、`padding: clamp(8px, 1vw, 14px) clamp(18px, 2.5vw, 30px) clamp(8px, 1vw, 14px) clamp(8px, 1vw, 14px)`
- `.q-hint`：`font-size: var(--hint)`
- `.reward`：`font-size: clamp(28px, 3vw, 38px)`、`padding: 6px 22px`

- [x] **Step 3: ResultView**

- `.result-page`：`padding: var(--page-pad)` + 左右/底安全区
- `.result-card`：`padding: clamp(32px, 5vw, 52px) clamp(24px, 7vw, 76px)`、`gap: clamp(18px, 3vh, 28px)`、`max-width: 100%`
- `.done-title`：`font-size: clamp(24px, 4.8vw, 44px)`
- `.big-star`：`width/height: clamp(64px, 18vw, 88px)`
- `.big-stars`：`gap: clamp(12px, 3vw, 22px)`
- `.sub`：`font-size: clamp(18px, 2.4vw, 26px)`
- `.result-actions`：`flex-wrap: wrap`、`gap: clamp(12px, 2vw, 24px)`
- `.home-btn` / `.next-btn`：`padding: 0 clamp(24px, 4vw, 38px)`

- [x] **Step 4: SettingsView**

- `.settings-page`：左右 `max(var(--page-pad), env(safe-area-inset-left/right))`
- `.title`：`var(--title-sm)`；`.spacer`：`width: var(--tap)`
- `.tip`：padding `clamp(14px, 2vw, 18px) clamp(18px, 2.6vw, 26px)`、font `clamp(17px, 2vw, 21px)`、margin 左右 `var(--page-pad)`
- `.set-unit`：margin 左右 `var(--page-pad)`、padding `clamp(16px, 2.4vw, 20px) clamp(16px, 3vw, 30px)`
- `.set-unit h2`：`var(--h2)`
- `.set-row`：`font-size: clamp(18px, 2.2vw, 24px)`、`gap: clamp(12px, 2vw, 18px)`、`padding: clamp(10px, 1.8vh, 14px) 0`
- `.set-row input`：`width/height: clamp(26px, 3vw, 32px)`

- [x] **Step 5: 验证**

Run: `npm test` → 全绿；`npm run build` → 成功

- [x] **Step 6: 提交**

```bash
git add src/views
git commit -m "style(views): 地图与答题页适配平板竖屏和手机"
```

---

### Task 5: PWA 允许任意方向

**Files:**
- Modify: `vite.config.ts`

- [x] **Step 1: 改方向**

```ts
orientation: 'any',
```

- [x] **Step 2: 验证构建**

Run: `npm run build` → 成功；`Get-Content dist/manifest.webmanifest` 中 `"orientation":"any"`

- [x] **Step 3: 提交**

```bash
git add vite.config.ts
git commit -m "fix(pwa): 允许任意方向安装启动"
```

---

### Task 6: 人工验收（不做代码提交）

- [ ] 1024×768：与改版前一致（返回按钮 72→80 属预期）
- [ ] 768×1024：五个页面无横向滚动
- [ ] 390×844：选项 2×2 不溢出；图片卡正常；配对可点；结算按钮不重叠
- [ ] 360×640：同上，必要时纵向滚动且题干可见
- [ ] 每个视口执行 `document.documentElement.scrollWidth <= window.innerWidth` 全为 true
- [ ] `npm run preview` 断网刷新可玩
