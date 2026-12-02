<script setup lang="ts">
import { onMounted } from 'vue'
import { useSpeech } from '../composables/useSpeech'
import type { SpeechPart } from '../composables/useTTS'

const props = defineProps<{ parts: SpeechPart[]; auto?: boolean }>()
const speech = useSpeech()

/** 点击朗读；按钮本身即用户手势，满足 iPad Safari 触发要求 */
function play(): void {
  speech.speakSequence(props.parts)
}

// auto 模式：进题自动朗读一次（导航栈由用户点击触发，可正常发声）
if (props.auto) onMounted(play)
defineExpose({ play })
</script>

<template>
  <button class="speaker-btn" aria-label="再听一遍" @click="play">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l4.6 3.6a1 1 0 0 0 1.6-.8V5.2a1 1 0 0 0-1.6-.8L8 8H5.5A1.5 1.5 0 0 0 4 9.5z" fill="currentColor" />
      <path d="M16.2 8.4a5 5 0 0 1 0 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M18.8 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  </button>
</template>

<style scoped>
.speaker-btn {
  width: var(--speaker);
  height: var(--speaker);
  border-radius: 50%;
  border: none;
  background: var(--primary);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 6px 0 var(--primary-dark);
  display: grid;
  place-items: center;
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.speaker-btn:active {
  transform: translateY(5px);
  box-shadow: 0 1px 0 var(--primary-dark);
}
.speaker-btn svg {
  width: calc(var(--speaker) * 0.48);
  height: calc(var(--speaker) * 0.48);
}
</style>
