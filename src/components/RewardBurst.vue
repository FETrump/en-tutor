<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { assetURL } from '../utils/asset'
import { BASE_REWARD_MS, BIG_REWARD_MS } from '../utils/celebration'
import type { RewardDef } from '../utils/celebration'

const props = defineProps<{ reward: RewardDef }>()
const emit = defineEmits<{ done: [] }>()

const isBase = computed(() => props.reward.kind === 'lightning')
const duration = computed(() => (isBase.value ? BASE_REWARD_MS : BIG_REWARD_MS))

let timer: number | undefined
let finished = false

/** 动画结束通知父组件解锁「继续」；多个结束来源只生效一次 */
function finish(): void {
  if (finished) return
  finished = true
  if (timer !== undefined) window.clearTimeout(timer)
  emit('done')
}

onMounted(() => {
  // 减少动态效果时立即结束，避免动画被关闭后按钮永远锁住
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    finish()
    return
  }
  // animationend 是主信号；兜底兜住被跳过或中断的动画
  timer = window.setTimeout(finish, duration.value + 200)
})

onUnmounted(() => {
  if (timer !== undefined) window.clearTimeout(timer)
})
</script>

<template>
  <div
    class="reward-burst"
    :class="[reward.kind, { big: !isBase }]"
    :style="{ '--reward-ms': `${duration}ms` }"
    aria-hidden="true"
    @animationend.self="finish"
  >
    <span class="burst-glow"></span>
    <span v-if="!isBase" class="speed-lines">
      <i v-for="n in 4" :key="n"></i>
    </span>
    <span v-if="isBase" class="flash-ring"></span>
    <img class="burst-icon" :src="assetURL(reward.src)" alt="" draggable="false" />
  </div>
</template>

<style scoped>
.reward-burst {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  overflow: hidden;
  pointer-events: none;
  animation: reward-root var(--reward-ms) linear both;
}
.burst-glow {
  position: absolute;
  width: min(70vw, 620px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 200, 0, 0.35), transparent 65%);
  animation: glow-pulse var(--reward-ms) ease-out both;
}
.burst-icon {
  position: relative;
  z-index: 1;
  height: auto;
  object-fit: contain;
}
.lightning .burst-icon {
  width: clamp(88px, 12vw, 150px);
  filter: drop-shadow(0 0 18px rgba(255, 200, 0, 0.6));
  animation: bolt-pop var(--reward-ms) cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.flash-ring {
  position: absolute;
  width: clamp(80px, 10vw, 140px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 5px solid rgba(255, 200, 0, 0.8);
  animation: ring-out var(--reward-ms) ease-out both;
}
.big .burst-icon {
  width: clamp(120px, 18vw, 220px);
  filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.15));
  animation: cross-screen var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.speed-lines {
  position: absolute;
  inset: 0;
}
.speed-lines i {
  position: absolute;
  top: 40%;
  left: -20%;
  width: clamp(70px, 14vw, 180px);
  height: 5px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255, 200, 0, 0.85));
  animation: line-whiz var(--reward-ms) ease-in both;
}
.speed-lines i:nth-child(2) { top: 48%; animation-delay: 80ms; }
.speed-lines i:nth-child(3) { top: 56%; animation-delay: 160ms; }
.speed-lines i:nth-child(4) { top: 64%; animation-delay: 240ms; }
@keyframes reward-root {
  0%, 78% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes glow-pulse {
  0% { transform: scale(0.4); opacity: 0; }
  35% { opacity: 1; }
  100% { transform: scale(1.15); opacity: 0; }
}
@keyframes bolt-pop {
  0% { opacity: 0; transform: scale(0.3) rotate(-18deg); }
  35% { opacity: 1; transform: scale(1.25) rotate(6deg); }
  70% { opacity: 1; transform: scale(1) rotate(0); }
  100% { opacity: 0; transform: scale(0.92); }
}
@keyframes ring-out {
  0% { transform: scale(0.5); opacity: 0.9; }
  100% { transform: scale(2.6); opacity: 0; }
}
@keyframes cross-screen {
  0% { transform: translateX(-125vw) translateY(12px) rotate(-2deg); }
  50% { transform: translateX(0) translateY(-14px) rotate(1deg); }
  100% { transform: translateX(125vw) translateY(8px) rotate(0); }
}
@keyframes line-whiz {
  0% { transform: translateX(0); opacity: 0; }
  30% { opacity: 0.9; }
  100% { transform: translateX(140vw); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .reward-burst,
  .reward-burst * { animation: none !important; }
}
</style>
