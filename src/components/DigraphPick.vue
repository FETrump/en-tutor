<script setup lang="ts">
import { computed } from 'vue'
import type { AnswerStatus, DigraphPickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'
import { assetURL } from '../utils/asset'

const props = withDefaults(
  defineProps<{
    question: DigraphPickQuestion
    disabled: boolean
    picked?: string | null
    status?: AnswerStatus
  }>(),
  { picked: null, status: 'idle' },
)
const emit = defineEmits<{ select: [digraph: string] }>()

// 每次进题重新打乱选项，避免孩子记住答案位置
const options = computed(() => shuffle(props.question.options))

/** 答案在单词中的位置；数据校验保证答案一定存在且只出现一次 */
const answerAt = computed(() => props.question.word.indexOf(props.question.answer))
const before = computed(() => props.question.word.slice(0, answerAt.value))
const after = computed(() =>
  props.question.word.slice(answerAt.value + props.question.answer.length),
)
const blankChars = computed(() => Math.max(props.question.answer.length, 1))
// 检查通过后才补全单词，检查前只高亮所选选项
const solved = computed(
  () => props.status === 'correct' && props.picked === props.question.answer,
)

function choose(option: string): void {
  if (props.disabled) return
  emit('select', option)
}
</script>

<template>
  <div class="digraph-board">
    <img
      class="digraph-image"
      :src="assetURL(question.image.src)"
      :alt="question.image.alt"
      draggable="false"
    />
    <div class="word-display" aria-label="挖空单词">
      <span class="word-part">{{ before }}</span>
      <span
        class="word-blank"
        :class="{ filled: solved }"
        :style="{ minWidth: blankChars + 'ch' }"
      >{{ solved ? question.answer : '' }}</span>
      <span class="word-part">{{ after }}</span>
    </div>
    <div class="digraph-options">
      <button
        v-for="option in options"
        :key="option"
        class="digraph-card"
        :class="{
          picked: picked === option,
          correct: status === 'correct' && option === question.answer,
          shake: status === 'wrong' && picked === option,
        }"
        :disabled="disabled"
        @click="choose(option)"
      >{{ option }}</button>
    </div>
  </div>
</template>

<style scoped>
.digraph-board {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(12px, 2vh, 18px);
  width: 100%;
}
.digraph-image {
  width: clamp(100px, 18vh, 160px);
  height: clamp(100px, 18vh, 160px);
  object-fit: contain;
}
.word-display {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 2px;
  font-size: clamp(36px, 5vw, 56px);
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--ink);
}
.word-blank {
  display: inline-block;
  border-bottom: 4px solid var(--border);
  color: var(--primary-dark);
  text-align: center;
  line-height: 1.1;
}
.word-blank.filled {
  border-bottom-color: var(--primary);
  color: var(--primary);
}
.digraph-options {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: clamp(12px, 2vw, 20px);
  width: 100%;
}
.digraph-card {
  /* 儿童点按区 ≥ 80px */
  min-width: clamp(90px, 12vw, 130px);
  min-height: 80px;
  padding: 8px 18px;
  border: 3px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  color: var(--blue-dark);
  font-family: inherit;
  font-size: clamp(28px, 3.6vw, 40px);
  font-weight: 900;
  box-shadow: 0 4px 0 var(--border);
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease,
    border-color 0.15s ease, background 0.15s ease;
}
.digraph-card:active { transform: translateY(4px); box-shadow: none; }
.digraph-card.picked {
  border-color: var(--blue);
  background: #e8f7ff;
  color: var(--blue-dark);
  box-shadow: 0 4px 0 var(--blue-dark);
}
.digraph-card.correct {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary-dark);
  box-shadow: 0 4px 0 var(--primary-dark);
  animation: digraph-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.digraph-card.shake {
  border-color: var(--red);
  animation: digraph-shake 0.4s ease;
}
@keyframes digraph-pop {
  from { transform: scale(0.85); }
  to { transform: scale(1); }
}
@keyframes digraph-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  75% { transform: translateX(6px); }
}
@media (prefers-reduced-motion: reduce) {
  .digraph-card.correct,
  .digraph-card.shake { animation: none; }
}
</style>
