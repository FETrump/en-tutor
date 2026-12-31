<script setup lang="ts">
import { computed } from 'vue'
import { SLOW_RATE, useSpeech } from '../composables/useSpeech'
import type { SpeechPart } from '../composables/useTTS'
import SpeakerIcon from './SpeakerIcon.vue'
import SlowIcon from './SlowIcon.vue'

const props = withDefaults(defineProps<{ parts: SpeechPart[]; slow?: boolean }>(), {
  slow: false,
})
const speech = useSpeech()
/** 本按钮的标识：只有自己发起的朗读才播动画；卡片音标等其它来源不让大按钮跟着动 */
const owner = {}
/**
 * 只有自己发起的朗读才播动画；自动朗读默认慢速，因此点亮黄色慢速按钮，
 * 与当前实际播放语速一致。
 */
const playing = computed(() => {
  if (!speech.speaking?.value) return false
  const from = speech.source?.value ?? null
  return from === owner || (from === null && props.slow)
})

/** 点击朗读；慢速按钮降到 SLOW_RATE，常速按钮保持原调用形状 */
function play(): void {
  if (props.slow) speech.speakSequence(props.parts, owner, { rate: SLOW_RATE })
  else speech.speakSequence(props.parts, owner)
}

defineExpose({ play })
</script>

<template>
  <button
    class="speaker-btn"
    :class="{ playing, slow }"
    :aria-label="slow ? '慢速再听一遍' : '再听一遍'"
    @click="play"
  >
    <SlowIcon v-if="slow" />
    <SpeakerIcon v-else />
  </button>
</template>

<style scoped>
.speaker-btn {
  position: relative;
  /* 固定宽高一致且禁止被 flex 压缩，避免不同容器下被拉成椭圆 */
  flex: none;
  width: var(--speaker);
  height: var(--speaker);
  min-width: var(--speaker);
  min-height: var(--speaker);
  aspect-ratio: 1 / 1;
  padding: 0;
  box-sizing: border-box;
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
/* 视觉可缩小，但用透明伪元素把点按区至少补到 80×80 */
.speaker-btn::before {
  content: '';
  position: absolute;
  inset: -8px;
  border-radius: 50%;
}
.speaker-btn:active {
  transform: translateY(5px);
  box-shadow: 0 1px 0 var(--primary-dark);
}
/* 慢速按钮用黄色区别于绿色常速按钮；白字在黄底上对比度不足，改用深棕 */
.speaker-btn.slow {
  background: var(--yellow);
  color: #6b5200;
  box-shadow: 0 6px 0 var(--yellow-dark);
}
.speaker-btn.slow:active {
  box-shadow: 0 1px 0 var(--yellow-dark);
}
.speaker-btn.slow.playing::after {
  border-color: var(--yellow-dark);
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
