# 大小写配对任意点击顺序实施计�?
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 让大小写配对题支持「先右后左」以及左右任意先后点击，同侧连点可切换选中项�?
**Architecture:** �?`MatchPairs.vue` 内用 `selectedLeft` / `selectedRight` 分别记录两侧选中项，任意一侧第二次点击形成两侧选中时立即判定；抖动状态改�?`{ up, low } | null`，错误时同时抖动两张卡。引导语文案同步去掉「先点左边」的限定�?
**Tech Stack:** Vue 3（Composition API + TypeScript）、Vitest 4 + @vue/test-utils、Vite�?
## Global Constraints

- UI 文案、代码注释、commit message 全部中文
- 点击�?�?80px，不依赖 hover
- 答错不扣分、不出现惩罚性文�?- 配对题不朗读、不显示喇叭按钮
- `npm test` 全绿才算完成
- 引导�?`en` / `zh` 必须成对维护�?`src/content/prompts.json`
- commit 格式：`type(scope): 中文摘要`，一�?commit 只讲一个主�?
---

### Task 1: 组件支持左右任意先后配对

**Files:**
- Modify: `src/components/MatchPairs.vue`
- Test: `tests/matchpairs.test.ts`

**Interfaces:**
- Consumes: `MatchPairsQuestion { type: 'match-pairs'; pairs: [string, string][] }`（来�?`src/types/content.ts`�?- Produces: 组件事件 `complete: []`、`wrong: []` 语义不变；新增内部状�?`selectedLeft`、`selectedRight`，不对外暴露

- [x] **Step 1: 写失败测�?*

�?`tests/matchpairs.test.ts` �?`describe('MatchPairs 大小写配�?, ...)` 内追加：

```ts
  it('先点右再点左也能正确配对', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'a').trigger('click')
    expect(findBtn(w, 'a').classes()).toContain('picked')
    await findBtn(w, 'A').trigger('click')
    expect(findBtn(w, 'A').classes()).toContain('matched')
    expect(findBtn(w, 'a').classes()).toContain('matched')
    expect(w.emitted('wrong')).toBeUndefined()
  })

  it('先点右再点左配对错误 emit wrong 且不标记', async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'b').trigger('click')
    await findBtn(w, 'A').trigger('click')
    expect(w.emitted('wrong')).toHaveLength(1)
    expect(findBtn(w, 'A').classes()).not.toContain('matched')
    expect(findBtn(w, 'b').classes()).not.toContain('matched')
  })

  it('同一侧连点切换选中项，不误报错�?, async () => {
    const w = mount(MatchPairs, { props: { question, disabled: false } })
    await findBtn(w, 'A').trigger('click')
    await findBtn(w, 'B').trigger('click')
    expect(w.emitted('wrong')).toBeUndefined()
    expect(findBtn(w, 'B').classes()).toContain('picked')
    expect(findBtn(w, 'A').classes()).not.toContain('picked')
    await findBtn(w, 'b').trigger('click')
    expect(findBtn(w, 'B').classes()).toContain('matched')
    expect(findBtn(w, 'b').classes()).toContain('matched')
  })
```

- [x] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/matchpairs.test.ts`
Expected: 新增 3 个用例失败（`先点右再点左` 用例�?`a` 没有 `picked` 类，点击 `A` 后也�?`matched`）�?
- [x] **Step 3: 改组件脚�?*

�?`src/components/MatchPairs.vue` �?`<script setup>` 段整体替换为�?
```ts
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { MatchPairsQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'

const props = defineProps<{ question: MatchPairsQuestion; disabled: boolean }>()
const emit = defineEmits<{ complete: []; wrong: [] }>()

// 左列保持数据原序（大写），右列打乱（小写�?const left = computed(() => props.question.pairs.map(([up]) => up))
const right = computed(() => shuffle(props.question.pairs.map(([, low]) => low)))
const matched = ref<Set<string>>(new Set())
// 两侧各自记录选中项：任意一侧先点都可以，第二次点另一侧时判定
const selectedLeft = ref('')
const selectedRight = ref('')
const shaking = ref<{ up: string; low: string } | null>(null)
const ready = computed(() => props.question.pairs.every(([up]) => matched.value.has(up)))
const matchedLower = computed(() => [...matched.value].map((u) => u.toLowerCase()))

watch(() => props.question, () => {
  matched.value = new Set()
  selectedLeft.value = ''
  selectedRight.value = ''
  shaking.value = null
})

function clearSelection(): void {
  selectedLeft.value = ''
  selectedRight.value = ''
}

function tryMatch(): void {
  const up = selectedLeft.value
  const low = selectedRight.value
  const isPair = props.question.pairs.some(([u, l]) => u === up && l === low)
  if (isPair) {
    matched.value.add(up)
    clearSelection()
    if (ready.value) emit('complete')
    return
  }
  clearSelection()
  shaking.value = { up, low }
  window.setTimeout(() => { shaking.value = null }, 450)
  emit('wrong')
}

function clickLeft(up: string): void {
  if (props.disabled || matched.value.has(up)) return
  selectedLeft.value = up
  if (selectedRight.value) tryMatch()
}

function clickRight(low: string): void {
  if (props.disabled || matchedLower.value.includes(low)) return
  selectedRight.value = low
  if (selectedLeft.value) tryMatch()
}
</script>
```

- [x] **Step 4: 改组件模板绑�?*

把模板中左右两列按钮改为�?
```vue
    <div class="pairs-col">
      <button
        v-for="up in left"
        :key="up"
        class="pair-card"
        :class="{ matched: matched.has(up), picked: selectedLeft === up, shake: shaking?.up === up }"
        :disabled="matched.has(up)"
        @click="clickLeft(up)"
      >{{ up }}</button>
    </div>
    <div class="pairs-divider"></div>
    <div class="pairs-col">
      <button
        v-for="low in right"
        :key="low"
        class="pair-card"
        :class="{ matched: matchedLower.includes(low), picked: selectedRight === low, shake: shaking?.low === low }"
        :disabled="matchedLower.includes(low)"
        @click="clickRight(low)"
      >{{ low }}</button>
    </div>
```

- [x] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/matchpairs.test.ts`
Expected: 全部用例 PASS（原�?5 �?+ 新增 3 个）�?
- [x] **Step 6: 提交**

```bash
git add src/components/MatchPairs.vue tests/matchpairs.test.ts
git commit -m "feat(match-pairs): 支持左右任意先后配对"
```

---

### Task 2: 引导语去掉「先点左边」限�?
**Files:**
- Modify: `src/content/prompts.json`

**Interfaces:**
- Consumes: `LevelView` 通过 `prompts.zh[question.type]` 读取显示文案，键名不�?- Produces: `match-pairs` 的中英文案更新，键集合不�?
- [x] **Step 1: 更新双语引导�?*

�?`src/content/prompts.json` 两处改为�?
```json
    "match-pairs": "Tap a letter and its match",
```

```json
    "match-pairs": "点一个字母，再点它的大小写好朋友",
```

- [x] **Step 2: 运行内容测试**

Run: `npx vitest run tests/content.test.ts`
Expected: PASS（`en` / `zh` 键成对且非空）�?
- [x] **Step 3: 提交**

```bash
git add src/content/prompts.json
git commit -m "fix(content): 配对题引导语不再限定先左后右"
```

---

### Task 3: 全量验证

**Files:** 无新增改�?
- [x] **Step 1: 跑全量单�?*

Run: `npm test`
Expected: 全部通过，无失败用例�?
- [x] **Step 2: 构建验证**

Run: `npm run build`
Expected: 构建成功，产�?`dist/`，无 TypeScript 报错�?
- [x] **Step 3: 手动验收（iPad 横屏尺寸�?*

进入大小写配对关�?
1. 先点小写 `a` 再点大写 `A` �?两格变绿并配成一�?2. 同一侧连点两个字�?�?只有后点的字母保持蓝色选中，不抖动、不报错
3. �?`A` 再点 `b` �?两张卡抖动，随后可重新选择
4. 四对全部配对 �?正常出现结算/下一题，不重复触�?
Expected: 以上全部符合，控制台无报错�?