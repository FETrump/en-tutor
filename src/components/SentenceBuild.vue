<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AnswerStatus, SentenceBuildQuestion } from '../types/content'
import { useSpeech } from '../composables/useSpeech'
import { shuffle } from '../utils/shuffle'
import { assetURL } from '../utils/asset'

const props = defineProps<{
  question: SentenceBuildQuestion
  disabled: boolean
  /** 检查后的反馈状态：答错时晃动槽位，由底部「检查」统一裁决 */
  status?: AnswerStatus
}>()
const emit = defineEmits<{ change: [words: string[]] }>()
const speech = useSpeech()

interface Chip {
  text: string
  /** 在正确句序中的下标，重复词也能区分 */
  index: number
}

const chips = ref<Chip[]>([])
const placedIndexes = ref<number[]>([])
const owner = {}

/** 每次换题重新打乱词块并清空答题槽 */
function reset(): void {
  chips.value = shuffle(props.question.words.map((text, index) => ({ text, index })))
  placedIndexes.value = []
}

watch(() => props.question, reset, { immediate: true })

const placedWords = computed(() => placedIndexes.value.map((i) => props.question.words[i]))

/** 点词块放进下一个空槽：顺序对不对不即时提示，只把当前排列交给父组件 */
function pick(item: Chip): void {
  if (props.disabled || used(item.index)) return
  placedIndexes.value.push(item.index)
  emit('change', placedWords.value)
  speech.speakSequence([{ text: item.text }], owner)
}

/** 点已填的槽位把词退回词块区，方便自己调整顺序 */
function removeAt(pos: number): void {
  if (props.disabled) return
  placedIndexes.value.splice(pos, 1)
  emit('change', placedWords.value)
}

function used(index: number): boolean {
  return placedIndexes.value.includes(index)
}
</script>

<template>
  <div class="sentence-board">
    <img
      class="sentence-image"
      :src="assetURL(question.image.src)"
      :alt="question.image.alt"
      draggable="false"
    />
    <div class="slot-row" :class="{ shake: status === 'wrong' }" aria-label="句子">
      <button
        v-for="(word, i) in placedWords"
        :key="'p' + i"
        class="slot filled"
        :disabled="disabled"
        @click="removeAt(i)"
      >{{ word }}</button>
      <span
        v-for="n in question.words.length - placedWords.length"
        :key="'e' + n"
        class="slot empty"
      ></span>
    </div>
    <div class="word-row">
      <button
        v-for="item in chips"
        :key="item.index"
        class="word-chip"
        :class="{ used: used(item.index) }"
        :disabled="disabled || used(item.index)"
        @click="pick(item)"
      >{{ item.text }}</button>
    </div>
  </div>
</template>

<style scoped>
.sentence-board {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(14px, 2.4vh, 22px);
  width: 100%;
}
.sentence-image {
  width: clamp(96px, 16vh, 150px);
  height: clamp(96px, 16vh, 150px);
  pointer-events: none;
}
.slot-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: clamp(8px, 1.2vw, 12px);
  min-height: 70px;
}
.slot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: clamp(64px, 8vw, 96px);
  min-height: 64px;
  padding: 6px 14px;
  border-radius: 14px;
  font-family: inherit;
  font-size: clamp(20px, 2.6vw, 28px);
  font-weight: 900;
}
.slot.empty {
  border: 3px dashed var(--border);
  background: rgba(255, 255, 255, 0.55);
}
.slot.filled {
  border: 2px solid var(--primary-dark);
  background: var(--primary-soft);
  color: var(--primary-dark);
  box-shadow: 0 4px 0 var(--primary-dark);
  cursor: pointer;
  animation: slot-in 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.word-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: clamp(10px, 1.6vw, 16px);
  max-width: 100%;
}
.word-chip {
  /* 儿童点按区 ≥ 80px */
  min-height: 80px;
  padding: 8px 22px;
  border: 2px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  color: var(--ink);
  font-family: inherit;
  font-size: clamp(20px, 2.6vw, 28px);
  font-weight: 900;
  box-shadow: 0 4px 0 var(--border);
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease, opacity 0.15s ease;
}
.word-chip:active { transform: translateY(4px); box-shadow: none; }
.word-chip.used {
  opacity: 0.25;
  cursor: default;
  box-shadow: none;
  transform: translateY(4px);
}
.slot-row.shake { animation: chip-shake 0.4s ease; }
@keyframes chip-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  75% { transform: translateX(6px); }
}
@keyframes slot-in {
  from { transform: scale(0.8); opacity: 0.6; }
  to { transform: scale(1); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .slot-row.shake, .slot.filled { animation: none; }
}
</style>
