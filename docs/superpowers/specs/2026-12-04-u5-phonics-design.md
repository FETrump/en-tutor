# U5 拼读进阶 · 设计文档

日期：2026-12-04
状态：已确认，待实施

## 1. 目标与范围

在 U1–U4 基础上继续扩展 U5「拼读进阶」，帮助孩子把自然拼读从单个字母推进到字母组合，并接触双音节词。

- 新增 1 个题型：`digraph-pick`（听单词，选字母组合）
- 新增 5 个关卡，覆盖 sh / ch / th / ee / oa
- 全部内容写入 `src/content/units.json`，不改动 U1–U4 的数据与交互
- 运行时完全离线，素材全部落本地
- 儿童体验：答错不惩罚、可无限重试；题目内容不翻译

## 2. 关卡设计

共 5 关，每关 5–6 题。

| 关卡 id | 标题 | 题数 | 内容 |
|---|---|---|---|
| `u5l1` | 拼读 sh | 5 | ship / fish / shoes / sheep / shark |
| `u5l2` | 拼读 ch | 5 | chair / cheese / chicken / cherry / chick |
| `u5l3` | 拼读 th | 5 | three / thumb / mouth / teeth / earth |
| `u5l4` | 拼读 ee / oa | 6 | tree / bee / seed / boat / coat / goat |
| `u5l5` | 双音节复习 | 6 | 3 道 digraph 复习 + 3 道 image-pick 双音节词 |

关卡图标：

- `u5l1`：`/emoji/ship.svg`
- `u5l2`：`/emoji/cheese.svg`
- `u5l3`：`/emoji/three.svg`
- `u5l4`：`/emoji/tree.svg`
- `u5l5`：`/emoji/trophy.svg`
- 单元 `icon`：`/emoji/abc.svg`

`u5l5` 题目：

- `digraph-pick`：seashell（sh）/ cheetah（ch）/ toothbrush（th）
- `image-pick`：flower / rainbow / tiger，均为双音节词

## 3. 题型定义

```ts
/** 字母组合题：听单词，从 4 个字母组合中选出它包含的那个 */
export interface DigraphPickQuestion {
  type: 'digraph-pick'
  /** 要学习和朗读的完整单词，如 "ship" */
  word: string
  /** 图片提示，使用本地素材 */
  image: { src: string; alt: string }
  /** 4 个字母组合选项，如 ["sh", "ch", "th", "ee"] */
  options: string[]
  /** 正确字母组合，必须是 word 的子串 */
  answer: string
}
```

`Question` 联合类型并入 `DigraphPickQuestion`。

### 3.1 交互

1. 进题自动朗读 `word`；顶部大喇叭重播同一个单词。
2. 题面显示图片 + 挖空单词：`ship` 且答案为 `sh` 时显示 `__ip`，挖空长度等于答案长度。
3. 下方 4 个大号字母组合按钮，每次进题打乱顺序。
4. 点对：按钮变绿、挖空补全为答案，父组件播放答对音效并推进。
5. 点错：按钮轻晃，父组件计错并重读单词，不扣分、可无限重试。
6. 选项点击区 ≥ 80px，横屏适配，无 hover 依赖。

### 3.2 组件边界

新增 `src/components/DigraphPick.vue`：

- Props：`question: DigraphPickQuestion`、`disabled: boolean`
- Emits：`select: [digraph: string]`
- 只负责题面与选项反馈；答对推进、答错计错由 `LevelView` 统一裁决

`LevelView` 增加：

- `contentParts()` 分支：`digraph-pick` 返回 `[{ text: q.word }]`
- 模板分发：在 `MatchPairs` 之前插入 `DigraphPick`，`@select="handlePick"`

## 4. 素材与许可

新增 19 个 Twemoji SVG，加入 `scripts/download-emoji.mjs` 的 `FILES` 映射后下载到 `public/emoji/`：

- sh：`ship` `sheep` `shark`
- ch：`chair` `cheese` `chicken` `cherry` `chick`
- th：`thumb` `teeth` `earth`
- ee：`tree` `bee` `seed`
- oa：`goat`
- 双音节：`flower` `seashell` `cheetah` `toothbrush`

复用已有素材：`fish` `shoes` `three` `mouth` `boat` `coat` `rainbow` `tiger`。

Twemoji 为 CC-BY 4.0，`public/credits.html` 已覆盖，无需新增署名。运行时只引用本地路径。

## 5. 朗读与提示语

- 新内容统一走系统英文语音（与 U2 单词一致），不预生成 mp3，`voice-map.json` 不变
- `prompts.json` 的 `en` / `zh` 成对新增：

```json
"digraph-pick": "Listen and pick the letter team"
```

```json
"digraph-pick": "听一听，选出单词里的字母组合"
```

- 引导语只显示、不朗读

## 6. 测试与验收

自动化：

- `tests/content.test.ts`
  - U1–U5 为 active，U6–U8 继续 planned 且无关卡
  - U5 共 5 关，每关 5–6 题
  - `digraph-pick`：4 个唯一选项、答案在选项中、`word` 包含 `answer`、图片文件存在
  - 覆盖 sh / ch / th / ee / oa 五个字母组合
  - `u5l5` 含 3 道双音节 `image-pick`
- `tests/digraphpick.test.ts`
  - 渲染图片、挖空单词、4 个选项
  - 答对高亮并抛出 `select`
  - 答错轻晃并抛出 `select`，不自行推进
  - `disabled` 时不响应
- `tests/levelview.test.ts`
  - U5 进关朗读单词
  - 答对后推进题号
- `tests/components.smoke.test.ts`
  - 新组件挂载冒烟

构建：

- `npm test` 全绿
- `npm run build` 成功，`dist/emoji/` 含新素材

手动：

- 主页出现 U5 节点，U4 通关后按线性链解锁
- 5 关均可玩，图片、挖空单词、选项显示正常
- 答对推进、答错轻晃并可重试
- 断网刷新后新素材仍可显示

## 7. 不做的事

- 不做双音节词拆分题（本次只通过 `image-pick` 接触双音节词）
- 不做 U6–U8 内容
- 不新增音色、不改动 U1–U4 数据与交互
