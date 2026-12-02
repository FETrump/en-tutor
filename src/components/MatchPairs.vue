<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { MatchPairsQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'

const props = defineProps<{ question: MatchPairsQuestion; disabled: boolean }>()
const emit = defineEmits<{ complete: []; wrong: [] }>()

// 左列保持数据原序（大写），右列打乱（小写）
const left = computed(() => props.question.pairs.map(([up]) => up))
const right = computed(() => shuffle(props.question.pairs.map(([, low]) => low)))
const matched = ref<Set<string>>(new Set())
const selected = ref('')
const shaking = ref('')
const ready = computed(() => props.question.pairs.every(([up]) => matched.value.has(up)))
const matchedLower = computed(() => [...matched.value].map((u) => u.toLowerCase()))

watch(() => props.question, () => {
  matched.value = new Set()
  selected.value = ''
  shaking.value = ''
})

function clickLeft(up: string): void {
  if (props.disabled || matched.value.has(up)) return
  selected.value = up
}

function clickRight(low: string): void {
  if (props.disabled || !selected.value) return
  const isPair = props.question.pairs.some(([u, l]) => u === selected.value && l === low)
  if (isPair) {
    matched.value.add(selected.value)
    selected.value = ''
    if (ready.value) emit('complete')
  } else {
    const wrongLeft = selected.value
    selected.value = ''
    shaking.value = wrongLeft + low
    window.setTimeout(() => { shaking.value = '' }, 450)
    emit('wrong')
  }
}
</script>

<template>
  <div class="pairs-board">
    <div class="pairs-col">
      <button
        v-for="up in left"
        :key="up"
        class="pair-card"
        :class="{ matched: matched.has(up), picked: selected === up, shake: shaking.startsWith(up) }"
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
        :class="{ matched: matchedLower.includes(low), shake: shaking.endsWith(low) }"
        :disabled="matchedLower.includes(low)"
        @click="clickRight(low)"
      >{{ low }}</button>
    </div>
  </div>
</template>

<style scoped>
.pairs-board {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 40px;
}
.pairs-col { display: flex; flex-direction: column; gap: 24px; }
.pairs-divider { width: 5px; height: 420px; background: rgba(0, 0, 0, 0.08); border-radius: 3px; }
.pair-card {
  width: 150px;
  height: 92px;
  font-family: inherit;
  font-size: 56px;
  font-weight: 800;
  border: 5px solid #e8e8e8;
  border-radius: 24px;
  background: #fff;
  color: var(--ink);
  box-shadow: var(--card-shadow);
  cursor: pointer;
  transition: transform 0.12s;
}
.pair-card:active { transform: translateY(4px); }
.pair-card.picked { border-color: var(--candy-blue); background: #e7f6ff; }
.pair-card.matched {
  border-color: var(--candy-green);
  background: #e8fbe9;
  color: var(--candy-green);
  cursor: default;
  animation: pop-in 0.3s ease;
}
</style>
