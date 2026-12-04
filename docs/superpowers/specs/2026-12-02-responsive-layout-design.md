# 多形态屏幕适配 · 设计文档（平板横屏 / 平板竖屏 / 手机竖屏）

日期：2026-12-02
仓库：C:\work\gitee\en-tutor（main）
前置：U1、U2 已完成；多邻国式浅色视觉已落地（commit `9e2b268`）

## 1. 目标

同一套代码在三种形态下都能**完整玩完一关**：

| 形态 | 参考视口 | 要求 |
|---|---|---|
| 平板横屏 | 1024×768（iPad） | 保持现状，视觉不变 |
| 平板竖屏 | 768×1024 | 完整可玩，布局不溢出 |
| 手机竖屏 | 390×844 / 360×640 | 完整可玩，紧凑 2×2 选项网格 |

共同硬约束：

- 儿童点按区不小于 80px（`--tap` 令牌，任何断点都不缩）
- 任何页面不得出现横向滚动（`document.scrollWidth <= innerWidth`）
- 答题途中旋转屏幕不丢状态、不重复朗读
- 竖屏不再出现「请把平板横过来玩哦」遮罩

## 2. 非目标

- 手机**横屏**（如 844×390）：只保证内容可纵向滚动、不被裁切，不做专门排版
- 小尺寸平板临界态（600–768px 宽横屏）：走基线尺寸即可，不单独调优
- 不引入容器查询（Container Queries）：老 iPadOS 不支持，收益不足以承担兼容风险
- 不改题目数据、解锁逻辑、进度存储与发音逻辑

## 3. 方案：尺寸令牌 + 两档断点

### 3.1 断点

| 档位 | 媒体条件 | 说明 |
|---|---|---|
| 基线 | 默认（≥600px 宽，含 iPad 横屏与竖屏） | 沿用现有像素尺寸；唯一可见变化是返回按钮 72→80px |
| 手机 | `@media (max-width: 599px)` | 整组令牌降档 + 结构性收窄 |
| 竖屏平板微调 | `@media (orientation: portrait) and (min-width: 600px)` | 地图页头允许换行；结果卡内边距收到 48px；其余尺寸不变 |

不用 `orientation` 做主判断：横竖屏都应连续适配，宽度才是真正的约束。

### 3.2 令牌表（`src/style.css` 的 `:root`）

| 令牌 | 基线 | 手机档 | 用途 |
|---|---|---|---|
| `--tap` | 80px | 80px | 点按区下限（硬保底） |
| `--page-pad` | 24px | 16px | 页面左右留白 |
| `--gap` | 24px | 14px | 卡片间距 |
| `--opt-w` | 260px | 160px | 选项卡最大宽（配合 3.3 的网格公式） |
| `--opt-h` | 150px | `clamp(88px, 12vh, 120px)` | 选项卡高 |
| `--opt-font` | 80px | `clamp(52px, 8vw, 64px)` | 字母字号 |
| `--img-size` | 120px | `clamp(84px, 22vw, 104px)` | 图片边长 |
| `--pair-w` | 150px | `clamp(96px, 29vw, 130px)` | 配对卡宽 |
| `--pair-h` | 88px | 80px | 配对卡高 |
| `--pair-font` | 52px | `clamp(38px, 11vw, 48px)` | 配对字母字号 |
| `--node` | 104px | 88px | 地图节点直径 |
| `--speaker` | 108px | 84px | 喇叭按钮直径 |
| `--page-title` | 42px | 28px | 地图主标题 |
| `--title-sm` | 38px | 28px | 设置页标题 |
| `--hint` | 27px | 20px | 题干说明 |
| `--h2` | 30px | 24px | 单元标题 |

**点按区例外（明确记录）**：`.back-btn` 由 72px 统一提到 `--tap`（80px），视觉影响可忽略；`.gear-btn` 为家长设置入口，保持 64px 不放大，避免手机页头挤压标题。

### 3.3 网格公式（消除横向溢出的核心）

选项卡与图片卡网格统一为：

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

- iPad 横屏：受 `max-width` 约束，仍是 260×150 的观感，与现状一致
- 手机竖屏：390px 宽时每卡约 160×100（卡片区总宽 334px 居中），点按区远大于 80px
- `minmax(0, 1fr)` 防止长内容撑破网格

### 3.4 逐文件改动清单

| 文件 | 改动 |
|---|---|
| `src/App.vue` | 删除 `.rotate-tip` 节点 |
| `src/style.css` | 新增令牌；删除旋转遮罩样式与 `rotate-phone` 动画；网格公式；顶栏/按钮走令牌；页面容器补 `env(safe-area-inset-*)`；手机档覆盖 |
| `src/views/HomeView.vue` | 页头允许换行、手机档隐藏副标题；手机档页头 gap 降到 14px、星标气泡收紧（图标 20px、字号 20px、padding 6px 14px）；单元卡 padding 走令牌；节点尺寸走 `--node`；`app-title` 走 `--page-title` |
| `src/views/LevelView.vue` | 顶栏 padding 收窄；题干卡走令牌；提示字号走令牌；奖励浮层字号手机档缩小 |
| `src/views/ResultView.vue` | 卡片 padding 手机档 32px；星星 `clamp(66px, 20vw, 88px)`；手机档按钮字号 24px、左右 padding 26px，容器 `flex-wrap: wrap` 兜底 |
| `src/views/SettingsView.vue` | 外边距/内边距走令牌；行字号与勾选框手机档降档 |
| `src/components/LetterPick.vue` | 选项卡引用令牌（字号、高度） |
| `src/components/ImagePick.vue` | 图片按 `--img-size`；网格公式 |
| `src/components/MatchPairs.vue` | 分隔线由固定 400px 改为 `align-self: stretch`；卡片与字号走 `--pair-*` |
| `src/components/LevelNode.vue` | 节点直径走 `--node`；字号相应降档 |
| `src/components/SpeakerButton.vue` | 直径走 `--speaker` |
| `vite.config.ts` | PWA `orientation: 'landscape'` → `'any'` |

### 3.5 安全区与短屏

- 页面容器：`padding-left/right: max(var(--page-pad), env(safe-area-inset-left/right))`
- 顶栏：`padding-top: max(var(--page-pad), env(safe-area-inset-top))`
- 内容高度不足时允许纵向滚动（`html, body` 保持可滚动），不设 `overflow: hidden` 裁切题目
- 背景 `SceneBackground` 为 `position: fixed`，滚动时保持铺满

## 4. 数据流与状态

无变化。布局纯 CSS 响应式，Vue 状态（题号、错误数、匹配集合）不依赖视口尺寸；旋转由浏览器重排，组件不重建，故不丢状态，也不会重复触发 `onMounted` 朗读。

## 5. 测试策略

jsdom 不支持媒体查询与布局计算，因此分层验证：

**单测（automated）**
- 新增：`App` 渲染后不存在 `.rotate-tip`
- 现有 63 个用例全部保持绿色（组件结构、交互逻辑不回归）

**人工验收矩阵（manual）**

| 视口 | 检查项 |
|---|---|
| 1024×768 | 与改版前视觉一致；地图、答题、配对、结算、设置无位移 |
| 768×1024 | 五个页面无横向滚动；地图页头不挤压；按钮 ≥80px |
| 390×844 | 选项 2×2 且不溢出；图片卡图不失真；配对各列可点；结算两按钮不重叠 |
| 360×640 | 同上，重点看纵向高度是否需滚动、滚动后题干不消失 |

每个视口执行脚本：`document.documentElement.scrollWidth <= window.innerWidth` 必须在五个页面全部为 true。

**构建验收**
- `npm test` 全绿
- `npm run build` 成功
- `npm run preview` 后断网刷新仍可玩，PWA 安装后旋转不再强制横屏

## 6. 风险与对策

| 风险 | 对策 |
|---|---|
| 手机上图片卡两列导致图片过小 | `--img-size` 下限 84px，卡片 padding 同步收窄 |
| 手机竖屏配对题两列 + 分隔线放不下 | 卡片 `clamp(96px, 29vw, 130px)`，间距降到 14px，分隔线改拉伸 |
| iOS 安全区裁切顶栏 | `env(safe-area-inset-*)` + `viewport-fit=cover`（已有） |
| PWA 仍锁横屏 | manifest `orientation: 'any'` 并复测安装态 |
| 多断点导致样式散乱 | 跨组件复用的尺寸只写在 `:root` 令牌表；单页一次性尺寸（如结算卡 padding）允许就地写死并注释说明 |

## 7. 提交拆分（实施阶段参考）

1. `feat(layout): 尺寸令牌与响应式网格`（style.css + 各组件引用）
2. `feat(app): 移除竖屏旋转遮罩`（App.vue + style.css 遮罩段 + 单测）
3. `style(views): 地图/答题/结算/设置适配竖屏`（四个视图）
4. `fix(pwa): 允许任意方向安装启动`（vite.config.ts）
