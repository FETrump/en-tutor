# 快乐学英语（en-tutor）

面向 5 岁儿童零基础英语闯关学习应用，iPad 横屏使用，参考多邻国式点击闯关。

## 开发

```powershell
npm install
npm run dev      # 本地开发
npm test         # Vitest 单元测试
npm run build    # 构建到 dist/
```

## 部署（GitHub Pages）

1. 仓库推送到 GitHub，Settings → Pages → Source 选择 "GitHub Actions"
2. push 到 main 后工作流自动测试、构建并发布
3. iPad Safari 打开站点 → 分享 → 添加到主屏幕，横屏全屏、离线可用

## 扩容：新增学习单元

只需向 `src/content/units.json` 追加单元数据（`status` 改 `active`、填入 `levels`），
解锁链与地图自动接入，无需改 UI 代码。题型支持 `letter-pick`、`match-pairs` 与 `image-pick`（听音选图）。

## 进度恢复

进度存于 localStorage（key `en-tutor-progress-v1`）。缓存被清后进 ⚙️ 设置页手动勾选已学关卡即可恢复。

## 素材署名

卡通图形素材来自 [Twemoji](https://github.com/jdecked/twemoji)，依据 CC BY 4.0 许可使用，已下载至 `public/emoji/`。
署名详情见 `/credits.html`。
