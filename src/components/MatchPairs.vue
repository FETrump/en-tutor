<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { MatchPairsQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'
import { SLOW_RATE, useSpeech } from '../composables/useSpeech'

const props = defineProps<{ question: MatchPairsQuestion; disabled: boolean }>()
const emit = defineEmits<{ complete: []; wrong: [] }>()
const speech = useSpeech()
const owner = {}

// 左列保持数据原序（大写），右列打乱（小写）
const left = computed(() => props.question.pairs.map(([up]) => up))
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
  speech.speakSequence([{ text: up }], owner, { rate: SLOW_RATE })
  selectedLeft.value = up
  if (selectedRight.value) tryMatch()
}

function clickRight(low: string): void {
  if (props.disabled || matchedLower.value.includes(low)) return
  selectedRight.value = low
  if (selectedLeft.value) tryMatch()
}
</script>

<template>
  <div class="pairs-board">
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
  </div>
</template>

<style scoped>
.pairs-board {
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: calc(var(--gap) * 1.5);
}
.pairs-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: clamp(12px, 2vh, 20px);
}
/* 分隔线随两列高度拉伸，短屏不再固定 400px */
.pairs-divider { width: 3px; align-self: stretch; background: var(--border); border-radius: 3px; }
.pair-card {
  width: var(--pair-w);
  height: var(--pair-h);
  font-family: inherit;
  font-size: var(--pair-font);
  font-weight: 800;
  border: 2px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: 0 4px 0 var(--border);
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease,
    border-color 0.15s ease, background 0.15s ease;
}
.pair-card:active { transform: translateY(4px); box-shadow: none; }
.pair-card.picked {
  border-color: var(--blue);
  background: #e8f7ff;
  box-shadow: 0 4px 0 var(--blue-dark);
}
.pair-card.matched {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary-dark);
  box-shadow: 0 4px 0 var(--primary-dark);
  cursor: default;
  animation: match-pop 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes match-pop {
  0% { transform: scale(1); }
  50% { transform: scale(1.06); }
  100% { transform: scale(1); }
}
</style>
