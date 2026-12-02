<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ImagePickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'

const props = defineProps<{ question: ImagePickQuestion; disabled: boolean }>()
const emit = defineEmits<{ select: [word: string] }>()

/**
 * 解析 public 素材路径：数据里存 /emoji/x.svg，构建时 BASE_URL 为相对前缀，
 * 这样部署到子路径（如 /en-tutor/）也能正确加载图片。
 */
function assetURL(src: string): string {
  return `${import.meta.env.BASE_URL}${src.replace(/^\//, '')}`
}

// 卡片每次进题重新打乱，避免孩子记住位置
const options = computed(() => shuffle(props.question.options))
const shaking = ref('')
const correct = ref('')
watch(() => props.question, () => { shaking.value = ''; correct.value = '' })

function choose(word: string): void {
  if (props.disabled) return
  // 错误轻晃；正确立即高亮，是否推进由父组件裁决
  if (word !== props.question.answer) {
    shaking.value = word
    window.setTimeout(() => { if (shaking.value === word) shaking.value = '' }, 450)
  } else {
    correct.value = word
  }
  emit('select', word)
}
</script>

<template>
  <div class="image-grid">
    <button
      v-for="opt in options"
      :key="opt.word"
      class="image-card"
      :class="{ shake: shaking === opt.word, correct: correct === opt.word }"
      @click="choose(opt.word)"
    >
      <!-- alt 用中文释义：不显示英文，避免靠认字代替听音 -->
      <img :src="assetURL(opt.src)" :alt="opt.alt" draggable="false" />
      <span v-if="correct === opt.word" class="check">✓</span>
    </button>
  </div>
</template>

<style scoped>
.image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(200px, 260px));
  gap: 24px;
  justify-content: center;
}
.image-card {
  position: relative;
  min-height: 170px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: 16px;
  cursor: pointer;
  box-shadow: 0 4px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease,
    border-color 0.15s ease, background 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}
.image-card:active { transform: translateY(4px); box-shadow: none; }
.image-card.correct {
  border-color: var(--primary);
  background: var(--primary-soft);
  box-shadow: 0 4px 0 var(--primary-dark);
  animation: correct-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.image-card.shake { border-color: var(--red); }
.image-card img { width: 120px; height: 120px; pointer-events: none; }
</style>
