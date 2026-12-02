<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { LetterPickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'

const props = defineProps<{ question: LetterPickQuestion; disabled: boolean }>()
const emit = defineEmits<{ select: [option: string] }>()

// 每换一道题重新洗牌，避免孩子记住位置
const options = computed(() => shuffle(props.question.options))
const shaking = ref('')
const correct = ref('')
watch(() => props.question, () => { shaking.value = ''; correct.value = '' })

function choose(opt: string): void {
  if (props.disabled) return
  // 错误轻晃；正确立即高亮，是否推进由父组件裁决
  if (opt !== props.question.answer) {
    shaking.value = opt
    window.setTimeout(() => { if (shaking.value === opt) shaking.value = '' }, 450)
  } else {
    correct.value = opt
  }
  emit('select', opt)
}
</script>

<template>
  <div class="options-grid">
    <button
      v-for="opt in options"
      :key="opt"
      class="option-card"
      :class="{ shake: shaking === opt, correct: correct === opt }"
      @click="choose(opt)"
    >
      <span class="opt-text">{{ opt }}</span>
      <span v-if="correct === opt" class="check">✓</span>
    </button>
  </div>
</template>
