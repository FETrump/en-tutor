<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ImagePickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'
import { useSpeech } from '../composables/useSpeech'

const props = defineProps<{ question: ImagePickQuestion; disabled: boolean }>()
const emit = defineEmits<{ select: [word: string] }>()
const speech = useSpeech()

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

/** 点击卡片上的音标标签，只朗读该单词，不触发选中 */
function readWord(word: string): void {
  if (props.disabled) return
  speech.speakSequence([{ text: word }])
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
      <div class="card-label">
        <span class="card-word">{{ opt.word }}</span>
        <button
          class="card-phonics"
          aria-label="朗读单词"
          @click.stop="readWord(opt.word)"
        >
          <span class="phonics-letter">{{ opt.word.charAt(0).toUpperCase() }}</span>
          <svg class="phonics-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l4.6 3.6a1 1 0 0 0 1.6-.8V5.2a1 1 0 0 0-1.6-.8L8 8H5.5A1.5 1.5 0 0 0 4 9.5z" fill="currentColor" />
            <path d="M16.2 8.4a5 5 0 0 1 0 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M18.8 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    </button>
  </div>
</template>

<style scoped>
.image-card {
  position: relative;
  /* 卡片高度跟随图片与下方文字自适应，手机档自动收紧 */
  min-height: calc(var(--img-size) + 90px);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: clamp(10px, 2vw, 16px);
  cursor: pointer;
  box-shadow: 0 4px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease,
    border-color 0.15s ease, background 0.15s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: clamp(8px, 1.5vw, 12px);
}
.image-card:active { transform: translateY(4px); box-shadow: none; }
.image-card.correct {
  border-color: var(--primary);
  background: var(--primary-soft);
  box-shadow: 0 4px 0 var(--primary-dark);
  animation: correct-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.image-card.shake { border-color: var(--red); }
.image-card img { width: var(--img-size); height: var(--img-size); pointer-events: none; }
/* 答对勾选定位到卡片右上角，不遮挡图片与文字 */
.check {
  position: absolute;
  top: clamp(8px, 1.5vw, 12px);
  right: clamp(8px, 1.5vw, 12px);
  font-size: clamp(20px, 2.5vw, 28px);
  color: var(--primary);
  pointer-events: none;
}
/* 单词与音标排列在图片下方，不覆盖图片 */
.card-label {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  width: 100%;
}
.card-word {
  font-size: clamp(16px, 2vw, 20px);
  font-weight: 900;
  color: var(--ink);
  pointer-events: auto;
  user-select: none;
}
.card-phonics {
  /* 儿童点按区 ≥ 80px */
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 2px solid var(--border);
  background: #fff;
  color: var(--primary);
  font-size: clamp(18px, 2.2vw, 24px);
  font-weight: 900;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 3px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.08s ease;
}
.phonics-letter { flex-shrink: 0; }
.phonics-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.card-phonics:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--border);
}
.card-phonics:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
</style>
