# 项目 Agent 指南：快乐学英语（en-tutor）

## 项目定位

面向 5 岁儿童零基础英语闯关学习应用，iPad **横屏**使用（PWA），参考多邻国式点击闯关。
当前已实现 U1「字母乐园」与 U2「单词主题乐园」；U3–U8 为规划中的扩展单元。

## 技术栈与命令

- Vite 8 + Vue 3（Composition API + TypeScript）+ vue-router 5（hash 模式）
- 测试：Vitest 4（jsdom）+ @vue/test-utils
- 离线：vite-plugin-pwa（Service Worker 预缓存）
- 朗读：浏览器 `speechSynthesis`（en-US，语速 0.85）；音效：Web Audio 合成，无音频文件

```powershell
npm install
npm run dev      # http://localhost:5173
npm test         # 全部单测，提交前必须全绿
npm run build    # 产出 dist/（含 manifest、sw.js）
npm run preview  # 构建产物预览
```

## 目录结构

```
src/
  content/units.json     关卡数据（唯一扩容入口）
  types/content.ts       内容类型定义
  composables/           useProgress / useTTS / useAudio
  components/            题型与视觉组件
  views/                 HomeView(地图) LevelView(答题) ResultView(结算) SettingsView(设置)
  utils/                 shuffle / stars
public/
  emoji/                 本地 Twemoji SVG（CC-BY 4.0）
  icon*.png              PWA 图标（由 scripts/make-icons.mjs 生成）
scripts/                 download-emoji.mjs / make-icons.mjs
tests/                   单测
docs/                    设计文档与实施计划（禁止提交 git）
```

## 硬性约定

1. **中文**：UI 文案、代码注释、commit message 全部中文
2. **Commit**：`type(scope): 中文摘要`，scope 用真实模块小写英文；一个 commit 只讲一个主题
3. **`docs/` 不提交**（已在 `.gitignore`）；不要删除其中的设计文档与计划
4. **iPad 横屏**：无 hover 依赖、点击区 ≥ 80px
5. **儿童体验**：答错不扣分、不出现惩罚性文案；关卡结束文案固定为
   `学完啦！休息一会儿吧 👋`
6. **进度**：localStorage key `en-tutor-progress-v1`；解锁为线性链（上一关 ≥1 星解锁下一关）；
   设置页可手动恢复，勾选不得降低已有星级
7. **测试**：新增逻辑必须有单测；`npm test` 全绿才算完成；视觉组件可用挂载冒烟测试
8. **素材**：不得依赖网络图片；所有插图下载到 `public/` 或 `src/assets/`，CC-BY 素材需在
   `public/credits.html` 署名。

## 如何扩展新单元（最重要）

只允许通过数据扩容，**不改 UI 代码**：

1. 在 `src/content/units.json` 中把目标单元的 `status` 改为 `active`，填入 `levels`
2. 每关 4–6 题，题目类型见 `src/types/content.ts`
3. 解锁链、地图、设置页、结算页会自动接入

已支持题型：

| type | 说明 | 字段 |
|---|---|---|
| `letter-pick` | 听音选字母 | `speak`、`options[4]`、`answer` |
| `match-pairs` | 大小写配对 | `pairs[4]`（左右各 4 个） |
| `image-pick` | 听音选图 | `speak`、`phonics?`、`options[4]{word,src,alt}`、`answer` |

> 新增题型时，先扩展 `src/types/content.ts` 与 `tests/content.test.ts` 校验，再写数据。

## 实施进度账本（跨天续做）

计划文件位于 `docs/superpowers/plans/`，每条步骤带 `- [ ]` 复选框：

- 完成一个任务后：勾选该任务的全部复选框 + 单独 commit
- 新会话接管时：读取计划文件，从第一个未勾选任务继续
- 不要跳过验证步骤（测试/构建/手动验收）

## 常用验收路径

主页 → 第一关（听音选字母）→ 通关结算 → 回主页看解锁 → ⚙️ 设置页勾选恢复/清空（二次确认）
→ 竖屏窗口出现"请把平板横过来玩哦" → `npm run build && npm run preview` 断网刷新仍可玩。
