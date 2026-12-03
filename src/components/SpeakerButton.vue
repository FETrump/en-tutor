<script setup lang="ts">
import { computed } from 'vue'
import { useSpeech } from '../composables/useSpeech'
import type { SpeechPart } from '../composables/useTTS'

const props = defineProps<{ parts: SpeechPart[] }>()
const speech = useSpeech()
/** 本按钮的标识：只有自己发起或进关自动朗读时动，卡片音标播放时不让大按钮跟着动 */
const owner = {}
const playing = computed(() => {
  if (!speech.speaking?.value) return false
  const from = speech.source?.value ?? null
  return from === null || from === owner
})

/** 点击朗读；按钮本身即用户手势，满足 iPad Safari 触发要求 */
function play(): void {
  speech.speakSequence(props.parts, owner)
}

defineExpose({ play })
</script>

<template>
  <button class="speaker-btn" :class="{ playing }" aria-label="再听一遍" @click="play">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l4.6 3.6a1 1 0 0 0 1.6-.8V5.2a1 1 0 0 0-1.6-.8L8 8H5.5A1.5 1.5 0 0 0 4 9.5z" fill="currentColor" />
      <path d="M16.2 8.4a5 5 0 0 1 0 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M18.8 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  </button>
</template>

<style scoped>
.speaker-btn {
  position: relative;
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
/* 播放中：喇叭随节奏轻轻放大缩小，外圈声波扩散，表达“正在出声” */
.speaker-btn.playing svg {
  animation: speaker-pulse 0.7s ease-in-out infinite;
  transform-origin: center;
}
.speaker-btn.playing::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid var(--primary);
  animation: speaker-ring 1s ease-out infinite;
  pointer-events: none;
}
@keyframes speaker-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.18); }
}
@keyframes speaker-ring {
  0% { transform: scale(1); opacity: 0.7; }
  100% { transform: scale(1.45); opacity: 0; }
}
/* 家长关闭系统动效时保留静态配色，不做无限动画 */
@media (prefers-reduced-motion: reduce) {
  .speaker-btn.playing svg { animation: none; }
  .speaker-btn.playing::after { animation: none; opacity: 0; }
}
</style>
