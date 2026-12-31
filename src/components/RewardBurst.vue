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
    <div class="burst-stage">
      <img class="burst-icon" :src="assetURL(reward.src)" alt="" draggable="false" />
    </div>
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
.burst-stage {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  transform-origin: center;
}
.burst-icon {
  position: relative;
  z-index: 1;
  height: auto;
  object-fit: contain;
  transform-origin: center;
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
}
.big .burst-stage {
  animation: cross-screen var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.burst-stage::before,
.burst-stage::after {
  content: '';
  position: absolute;
  pointer-events: none;
}

/* 直升机：旋翼旋转 + 悬停颠簸 */
.helicopter .burst-stage {
  animation: heli-fly var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.helicopter .burst-stage::before {
  left: 36.8%;
  top: 5.3%;
  width: 74%;
  height: 6%;
  clip-path: polygon(0 50%, 12% 0, 88% 0, 100% 50%, 88% 100%, 12% 100%);
  background:
    radial-gradient(circle closest-side at 50% 50%, #1f1f1f 0 22%, #8a8a8a 25% 40%, transparent 44%),
    linear-gradient(90deg, transparent 0, rgba(70, 70, 70, 0.55) 8%, #4a4a4a 20%, #2f2f2f 50%, #4a4a4a 80%, rgba(70, 70, 70, 0.55) 92%, transparent 100%);
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.22));
  transform: translateX(-50%);
  transform-origin: center;
  z-index: 3;
  animation: rotor-spin 0.22s linear infinite;
}
.helicopter .burst-stage::after {
  left: 36.8%;
  top: 1%;
  width: 78%;
  height: 15%;
  border-radius: 50%;
  background: repeating-conic-gradient(from 0deg at 50% 50%, rgba(90, 90, 90, 0.3) 0 14deg, rgba(90, 90, 90, 0.04) 20deg 34deg);
  filter: blur(1px);
  opacity: 0.7;
  transform: translateX(-50%);
  transform-origin: center;
  z-index: 2;
  animation: rotor-disc 0.22s linear infinite;
}
.helicopter .burst-icon {
  animation: heli-bob 0.45s ease-in-out infinite alternate;
}

/* 火箭：尾部喷火 + 烟雾 + 垂直发射 */
.rocket .burst-stage {
  animation: rocket-launch var(--reward-ms) cubic-bezier(0.22, 0.7, 0.3, 1) both;
}
.rocket .burst-stage::after {
  left: 50%;
  top: 82%;
  width: 26%;
  height: 45%;
  border-radius: 50% 50% 45% 45%;
  background: radial-gradient(circle at 50% 18%, #fff8b0 0 18%, #ffc800 38%, #ff7a00 66%, transparent 72%);
  filter: blur(1px);
  transform-origin: top center;
  animation: rocket-flame 0.12s ease-in-out infinite alternate;
}
.rocket .burst-stage::before {
  left: 50%;
  top: 95%;
  width: 38%;
  height: 28%;
  background:
    radial-gradient(circle at 35% 40%, rgba(255, 255, 255, 0.9) 0 18%, transparent 24%),
    radial-gradient(circle at 65% 55%, rgba(230, 230, 230, 0.85) 0 16%, transparent 22%);
  opacity: 0;
  animation: rocket-smoke 0.55s ease-out infinite;
}
.rocket .burst-icon {
  filter: drop-shadow(0 0 18px rgba(255, 150, 0, 0.55)) drop-shadow(0 8px 10px rgba(0, 0, 0, 0.15));
  animation: rocket-vibe 0.12s ease-in-out infinite alternate;
}

/* 飞机：俯冲飞行 + 尾迹 */
.plane .burst-stage {
  animation: plane-fly var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.plane .burst-stage::after {
  right: 88%;
  top: 46%;
  width: 70%;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.95));
  animation: plane-trail 0.35s linear infinite;
}
.plane .burst-icon {
  animation: plane-bank 0.42s ease-in-out infinite alternate;
}

/* 轮船 / 航母 / 小船：破浪前进 */
.ship .burst-stage,
.carrier .burst-stage,
.boat .burst-stage {
  animation: ship-sail var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.ship .burst-stage::after,
.carrier .burst-stage::after,
.boat .burst-stage::after {
  left: 2%;
  right: 2%;
  top: 88%;
  height: 10%;
  border-radius: 50%;
  border-top: 4px solid rgba(28, 176, 246, 0.8);
  animation: ship-wave 0.4s ease-in-out infinite alternate;
}
.ship .burst-icon,
.carrier .burst-icon,
.boat .burst-icon {
  animation: ship-rock 0.5s ease-in-out infinite alternate;
}

/* 火车：疾驰 + 蒸汽 */
.train .burst-stage {
  animation: train-run var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.train .burst-stage::before {
  right: 10%;
  top: 8%;
  width: 26%;
  height: 24%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.9) 0 35%, transparent 42%);
  animation: train-smoke 0.45s ease-out infinite;
}
.train .burst-icon {
  animation: train-chug 0.2s ease-in-out infinite alternate;
}

/* 汽车 / 出租车 / 卡车 / 公交车 / 坦克：颠簸疾驰 + 地面阴影 */
.car .burst-stage,
.taxi .burst-stage,
.truck .burst-stage,
.bus .burst-stage,
.tank .burst-stage {
  animation: vehicle-drive var(--reward-ms) cubic-bezier(0.3, 0.6, 0.5, 1) both;
}
.car .burst-stage::after,
.taxi .burst-stage::after,
.truck .burst-stage::after,
.bus .burst-stage::after,
.tank .burst-stage::after {
  left: 8%;
  right: 8%;
  top: 86%;
  height: 10%;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(60, 60, 60, 0.25), transparent 70%);
  animation: vehicle-shadow 0.18s ease-in-out infinite alternate;
}
.car .burst-icon,
.taxi .burst-icon,
.truck .burst-icon,
.bus .burst-icon,
.tank .burst-icon {
  animation: vehicle-bump 0.18s ease-in-out infinite alternate;
}

/* 自行车：轻快跳跃前进 */
.bike .burst-icon {
  animation: bike-wobble 0.3s ease-in-out infinite alternate;
}

@keyframes heli-fly {
  0% { transform: translateX(-125vw) translateY(12px) rotate(-3deg); }
  50% { transform: translateX(0) translateY(-18px) rotate(2deg); }
  100% { transform: translateX(125vw) translateY(-6px) rotate(-2deg); }
}
@keyframes heli-bob {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-5px) rotate(1deg); }
}
@keyframes rotor-spin {
  0%, 100% { transform: translateX(-50%) scaleX(1); }
  50% { transform: translateX(-50%) scaleX(0.18); }
}
@keyframes rotor-disc {
  0%, 100% { transform: translateX(-50%) scaleX(1); opacity: 0.75; }
  50% { transform: translateX(-50%) scaleX(0.88) scaleY(1.15); opacity: 0.45; }
}
@keyframes rocket-launch {
  0% { transform: translateY(68vh) scale(0.55); opacity: 0.6; }
  22% { transform: translateY(18vh) scale(0.8); opacity: 1; }
  55% { transform: translateY(-6vh) scale(1.05); }
  100% { transform: translateY(-120vh) scale(1.15); opacity: 0.9; }
}
@keyframes rocket-flame {
  from { transform: translateX(-50%) scaleY(0.75) scaleX(0.9); opacity: 0.85; }
  to { transform: translateX(-50%) scaleY(1.15) scaleX(1.05); opacity: 1; }
}
@keyframes rocket-smoke {
  0% { opacity: 0; transform: translate(-50%, 0) scale(0.6); }
  30% { opacity: 0.9; }
  100% { opacity: 0; transform: translate(-50%, 26%) scale(1.1); }
}
@keyframes rocket-vibe {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-2px) rotate(1deg); }
}
@keyframes plane-fly {
  0% { transform: translateX(-125vw) translateY(20vh) rotate(-4deg); }
  50% { transform: translateX(0) translateY(-12px) rotate(4deg); }
  100% { transform: translateX(125vw) translateY(-18vh) rotate(-2deg); }
}
@keyframes plane-bank {
  from { transform: rotate(-4deg) translateY(0); }
  to { transform: rotate(4deg) translateY(-4px); }
}
@keyframes plane-trail {
  from { opacity: 0; transform: translateX(12px) scaleX(0.4); }
  40% { opacity: 0.9; }
  to { opacity: 0; transform: translateX(-16px) scaleX(1.1); }
}
@keyframes ship-sail {
  0% { transform: translateX(-125vw) translateY(10px) rotate(-2deg); }
  50% { transform: translateX(0) translateY(-10px) rotate(2deg); }
  100% { transform: translateX(125vw) translateY(6px) rotate(-1deg); }
}
@keyframes ship-rock {
  from { transform: rotate(-3deg); }
  to { transform: rotate(3deg); }
}
@keyframes ship-wave {
  from { opacity: 0.45; transform: scaleX(0.85); }
  to { opacity: 0.95; transform: scaleX(1.1); }
}
@keyframes train-run {
  0% { transform: translateX(-125vw) translateY(12px) rotate(-1deg); }
  50% { transform: translateX(0) translateY(-8px) rotate(1deg); }
  100% { transform: translateX(125vw) translateY(8px) rotate(-1deg); }
}
@keyframes train-chug {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-3px) rotate(1deg); }
}
@keyframes train-smoke {
  0% { opacity: 0; transform: translate(0, 0) scale(0.5); }
  35% { opacity: 0.85; }
  100% { opacity: 0; transform: translate(10%, -55%) scale(1.25); }
}
@keyframes vehicle-drive {
  0% { transform: translateX(-125vw) translateY(10px) rotate(-1deg); }
  50% { transform: translateX(0) translateY(-8px) rotate(1deg); }
  100% { transform: translateX(125vw) translateY(6px) rotate(-1deg); }
}
@keyframes vehicle-bump {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-3px) rotate(1deg); }
}
@keyframes vehicle-shadow {
  from { opacity: 0.4; transform: scaleX(0.8); }
  to { opacity: 0.8; transform: scaleX(1.1); }
}
@keyframes bike-wobble {
  from { transform: rotate(-4deg) translateY(0); }
  to { transform: rotate(4deg) translateY(-4px); }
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
  .reward-burst *,
  .reward-burst *::before,
  .reward-burst *::after { animation: none !important; }
}
</style>
