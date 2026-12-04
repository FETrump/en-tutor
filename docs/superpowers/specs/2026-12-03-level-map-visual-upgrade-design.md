# 主页关卡地图视觉升级设计

日期：2026-12-03
状态：已确认，待实施

## 背景与目标

主页目前是「单元卡片 + 蜿蜒小路 + 绿色圆钮」。所有可玩关卡都只显示 `GO`，通关后显示对勾，
孩子看不出每关学什么，视觉层次也偏单一。

本次只改主页关卡地图（`HomeView` / `LevelNode`），目标：

1. 每个关卡圆钮显示与内容相关的生动图标
2. 节点跟随单元主色，增强地图分区感
3. 未解锁关卡仍能看到图标，但灰调并带小锁徽章

明确不做：关卡旁边的卡通装饰、答题页改造、新增下载素材。

## 方案选择

- **采用**：数据驱动图标 + 单元配色 3D 节点
- 放弃：纯 CSS 美化（看不出内容）；每关大插画卡片（破坏现有小路交互，风险大）

## 数据结构

```ts
export interface Level {
  id: string
  title: string
  /** 关卡图标：/emoji/xxx.svg 本地图片，或 "A"、"Aa" 这类短文本 */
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

- `icon` 以 `/` 开头按图片渲染，否则按大字渲染（UI 侧截断到 2 个字符）
- 图标全部复用 `public/emoji/` 现有素材，不新增下载

### 图标分配

| 单元/关卡 | icon |
|---|---|
| u1 字母乐园 | `/emoji/abc.svg` |
| u1l1 A – E | `A` |
| u1l2 F – J | `F` |
| u1l3 K – O | `K` |
| u1l4 P – T | `P` |
| u1l5 U – Z | `U` |
| u1l6 大小写配对 | `Aa` |
| u1l7 字母大闯关 | `/emoji/trophy.svg` |
| u2 单词主题乐园 | `/emoji/cat.svg` |
| u2l1 动物 1 | `/emoji/cat.svg` |
| u2l2 动物 2 | `/emoji/monkey.svg` |
| u2l3 水果 | `/emoji/apple.svg` |
| u2l4 颜色 | `/emoji/blue.svg` |
| u2l5 数字 1–6 | `/emoji/one.svg` |
| u2l6 身体 | `/emoji/eye.svg` |
| u2l7 家人 | `/emoji/baby.svg` |
| u2l8 单词大复习 | `/emoji/trophy.svg` |

planned 单元（u3–u8）不要求 `icon`，头部继续显示现有色点。

## 节点视觉

`LevelNode` 新增 `unitColor`、`icon` 两个 props，根节点写入 `--unit`。

- **可玩节点**：单元色 3D 渐变（顶部提亮、底部加深）+ 底部实心投影；中间图标；
  彩色 Twemoji 下垫半透明白色内圈，文本图标用白色粗体
- **未解锁**：浅灰节点、图标 `grayscale + opacity` 灰调但仍可见，右上角小锁徽章，标题淡化
- **已通关**：图标全彩，右上角星星徽章，右下角绿色对勾徽章
- **当前可玩**：单元色呼吸光圈；点按整体下沉
- 圆钮直径、点按区、标题胶囊维持现状；动效遵守 `prefers-reduced-motion`

## 单元头部

- 色块从纯色圆角方块升级为「单元色底 + 图标」徽章
- 图标为本地图片时用白色内圈托底；保留标题、副标题、关卡数
- planned 单元保持现状

## 无障碍

- 节点按钮 `aria-label` 保持「标题」「标题（未解锁）」
- 图标与标题文字重复，图片 `alt=""`，不参与朗读

## 测试与验收

- `tests/content.test.ts`：active 单元必须有 `icon`；每关 `icon` 非空；
  `/emoji/` 图标文件必须存在
- 新增 `tests/levelnode.test.ts`：图片图标、文本图标、锁定仍显示图标 + 锁徽章、
  通关显示对勾与星数
- 验收命令：`npm test`、`npm run build`
- 手动验收：主页查看未解锁 / 当前可玩 / 已通关三种状态，确认图标与节点配色正确

## 实施边界

- 改动文件：`src/content/units.json`、`src/types/content.ts`、`src/components/LevelNode.vue`、
  `src/views/HomeView.vue`、`tests/content.test.ts`、新增 `tests/levelnode.test.ts`
- 不改朗读、进度、解锁链、答题页逻辑
