<script setup lang="ts">
import { computed } from 'vue'
import type { AnswerStatus, LetterPickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'

const props = withDefaults(
  defineProps<{
    question: LetterPickQuestion
    disabled: boolean
    picked?: string | null
    status?: AnswerStatus
  }>(),
  { picked: null, status: 'idle' },
)
const emit = defineEmits<{ select: [option: string] }>()

// 每换一道题重新洗牌，避免孩子记住位置
const options = computed(() => shuffle(props.question.options))

// 点击只记录选择，是否答对由底部「检查」按钮统一裁决
function choose(opt: string): void {
  if (props.disabled) return
  emit('select', opt)
}
</script>

<template>
  <div class="options-grid">
    <button
      v-for="opt in options"
      :key="opt"
      class="option-card"
      :class="{
        picked: picked === opt,
        correct: status === 'correct' && opt === question.answer,
        shake: status === 'wrong' && picked === opt,
      }"
      @click="choose(opt)"
    >
      <span class="opt-text">{{ opt }}</span>
      <span v-if="status === 'correct' && opt === question.answer" class="check">✓</span>
    </button>
  </div>
</template>
