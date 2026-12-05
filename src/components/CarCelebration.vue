<script setup lang="ts">
import { computed } from 'vue'
import type { CarTier } from '../utils/celebration'
import { assetURL } from '../utils/asset'

const props = withDefaults(
  defineProps<{
    /** 1–4 级，越高特效越丰富 */
    tier: CarTier
    /** 单元名称，用于通关横幅 */
    unitTitle?: string
  }>(),
  { unitTitle: '' },
)

const sparkCount = computed(() => [0, 4, 9, 14, 20][props.tier])
const sparks = computed(() =>
  Array.from({ length: sparkCount.value }, (_, i) => ({
    x: `${12 + ((i * 17) % 76)}%`,
    y: `${18 + ((i * 11) % 58)}%`,
    delay: `${(i % 6) * 0.07}s`,
    scale: `${0.5 + ((i * 7) % 5) * 0.11}`,
  })),
)

const confettiCount = computed(() => [0, 6, 12, 18, 26][props.tier])
const confetti = computed(() =>
  Array.from({ length: confettiCount.value }, (_, i) => ({
    left: `${(i * 37) % 100}%`,
    delay: `${(i % 7) * 0.06}s`,
    color: ['#ffc800', '#58cc02', '#1cb0f6', '#ce82ff', '#ff4b4b'][i % 5],
    '--fall-duration': `${(1.5 * (0.7 + ((i * 13) % 5) * 0.12)).toFixed(2)}s`,
  })),
)
</script>

<template>
  <div class="car-celebration" :class="`tier-${tier}`" aria-hidden="true">
    <div class="celebration-sky"></div>

    <p class="unit-banner">
      <span class="banner-star">★</span>
      {{ unitTitle ? `${unitTitle} 全部通关！` : '单元全部通关！' }}
    </p>

    <div class="confetti">
      <i
        v-for="(piece, index) in confetti"
        :key="`confetti-${index}`"
        class="confetti-piece"
        :style="{ ...piece, animationDelay: piece.delay }"
      ></i>
    </div>

    <div class="road"><span class="road-line"></span></div>

    <div class="car-track">
      <div class="car-wrap">
        <span class="trail"></span>
        <span v-for="line in 3" :key="`line-${line}`" class="speed-line" :class="`line-${line}`"></span>
        <img class="car" :src="assetURL('/emoji/car.svg')" alt="" draggable="false" />
        <span class="flame"></span>
        <span
          v-for="(spark, index) in sparks"
          :key="`spark-${index}`"
          class="spark"
          :style="{
            left: spark.x,
            top: spark.y,
            animationDelay: spark.delay,
            '--scale': spark.scale,
          }"
        ></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.car-celebration {
  position: fixed;
  inset: 0;
  z-index: 90;
  overflow: hidden;
  pointer-events: none;
}
.celebration-sky {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 70%, rgba(255, 255, 255, 0.5), transparent 55%);
  animation: sky-glow 1.2s ease-in-out infinite alternate;
}
.unit-banner {
  position: absolute;
  top: clamp(14px, 4vh, 46px);
  left: 50%;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100% - 32px);
  padding: 10px clamp(20px, 3vw, 34px);
  border: 3px solid var(--yellow);
  border-radius: 999px;
  background: var(--surface);
  box-shadow: 0 6px 0 rgba(230, 168, 0, 0.35);
  color: var(--ink);
  font-size: clamp(20px, 2.6vw, 32px);
  font-weight: 900;
  white-space: nowrap;
  transform: translate(-50%, -20px) scale(0.8);
  opacity: 0;
  animation: banner-pop 0.55s 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}
.banner-star { color: var(--yellow); }

.road {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: clamp(84px, 16vh, 148px);
  background: linear-gradient(180deg, rgba(28, 176, 246, 0.16), rgba(28, 176, 246, 0.34));
  border-top: 3px solid rgba(255, 255, 255, 0.75);
}
.road-line {
  position: absolute;
  top: 52%;
  left: -40px;
  width: calc(100% + 80px);
  height: 7px;
  background: repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.95) 0 42px, transparent 42px 84px);
  transform: translateY(-50%);
  animation: road-slide 0.55s linear infinite;
}

.car-track {
  position: absolute;
  left: 0;
  right: 0;
  bottom: clamp(42px, 8vh, 78px);
  height: 0;
}
.car-wrap {
  position: absolute;
  left: 0;
  bottom: 0;
  width: clamp(112px, 15vw, 178px);
  height: clamp(70px, 9vw, 112px);
  animation: car-drive 2.9s cubic-bezier(0.36, 0.01, 0.6, 1) forwards;
}
.car {
  position: absolute;
  left: 0;
  bottom: 0;
  width: clamp(112px, 15vw, 178px);
  height: auto;
  transform: scaleX(-1);
  animation: car-bob 0.26s ease-in-out infinite alternate;
  filter: drop-shadow(0 8px 6px rgba(0, 0, 0, 0.18));
}

.trail {
  position: absolute;
  right: 58%;
  top: 52%;
  width: clamp(100px, 17vw, 240px);
  height: clamp(16px, 2.6vw, 30px);
  border-radius: 999px;
  transform: translateY(-50%);
  opacity: 0;
  filter: blur(2px);
  background: linear-gradient(90deg, transparent, rgba(28, 176, 246, 0.6));
  animation: trail-glow 0.35s ease-in-out infinite alternate;
}
.speed-line {
  position: absolute;
  left: -20px;
  width: clamp(44px, 7vw, 92px);
  height: 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 0 8px rgba(28, 176, 246, 0.55);
  opacity: 0;
  animation: line-streak 0.42s linear infinite;
}
.line-1 { top: 28%; animation-delay: 0s; }
.line-2 { top: 50%; animation-delay: 0.12s; }
.line-3 { top: 72%; animation-delay: 0.24s; }

.flame {
  position: absolute;
  left: 18%;
  bottom: 14%;
  width: clamp(22px, 3vw, 38px);
  height: clamp(16px, 2.4vw, 28px);
  border-radius: 50% 50% 45% 45%;
  background: radial-gradient(circle at 60% 40%, #fff6a8, #ffc800 38%, #ff6b00 72%, transparent 74%);
  opacity: 0;
  transform: translateX(-120%) scale(0.4);
}

.spark {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--yellow);
  box-shadow: 0 0 12px 4px rgba(255, 200, 0, 0.55);
  opacity: 0;
  transform: scale(var(--scale));
  animation: sparkle 0.65s ease-out infinite;
}

.confetti {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.confetti-piece {
  position: absolute;
  top: -24px;
  width: 11px;
  height: 18px;
  border-radius: 3px;
  background: currentColor;
  opacity: 0;
  animation: confetti-fall var(--fall-duration) ease-in forwards;
}
.tier-2 .confetti-piece { opacity: 1; }
.tier-3 .confetti-piece,
.tier-4 .confetti-piece { opacity: 1; }

.tier-1 .trail {
  opacity: 0.55;
}
.tier-2 .trail {
  opacity: 0.85;
  background: linear-gradient(90deg, transparent, #58cc02, #1cb0f6);
}
.tier-2 .spark { animation-duration: 0.55s; }
.tier-3 .trail {
  opacity: 0.95;
  height: clamp(22px, 3.2vw, 38px);
  background: linear-gradient(90deg, transparent, #ff4b4b, #ffc800, #58cc02, #1cb0f6, #ce82ff);
  filter: blur(1px) saturate(1.25);
}
.tier-3 .car {
  filter: drop-shadow(0 0 10px rgba(255, 200, 0, 0.85)) drop-shadow(0 8px 6px rgba(0, 0, 0, 0.18));
}
.tier-3 .spark { animation-duration: 0.48s; }
.tier-4 .trail {
  opacity: 1;
  height: clamp(30px, 4vw, 48px);
  background: linear-gradient(90deg, transparent, #ff4b4b, #ffc800, #58cc02, #1cb0f6, #ce82ff);
  filter: blur(0.5px) saturate(1.6);
  box-shadow: 0 0 32px 10px rgba(206, 130, 255, 0.35);
}
.tier-4 .car {
  filter: drop-shadow(0 0 16px rgba(255, 200, 0, 0.95)) drop-shadow(0 0 26px rgba(28, 176, 246, 0.55))
    drop-shadow(0 8px 6px rgba(0, 0, 0, 0.18));
}
.tier-4 .flame {
  opacity: 1;
  animation: flame-flicker 0.18s ease-in-out infinite alternate;
}
.tier-4 .spark { animation-duration: 0.38s; }
.tier-4 .road {
  background: linear-gradient(180deg, rgba(28, 176, 246, 0.2), rgba(206, 130, 255, 0.32));
}

@keyframes car-drive {
  0% { transform: translate3d(-32vw, 0, 0) rotate(-2deg); }
  12% { transform: translate3d(-12vw, -7px, 0) rotate(-1deg); }
  50% { transform: translate3d(45vw, 0, 0) rotate(0deg); }
  88% { transform: translate3d(105vw, -7px, 0) rotate(1deg); }
  100% { transform: translate3d(126vw, 0, 0) rotate(0deg); }
}
@keyframes car-bob {
  from { transform: scaleX(-1) translateY(0); }
  to { transform: scaleX(-1) translateY(-3px); }
}
@keyframes banner-pop {
  to { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
@keyframes road-slide {
  to { transform: translate(-84px, -50%); }
}
@keyframes line-streak {
  0% { opacity: 0; transform: translateX(0) scaleX(0.5); }
  30% { opacity: 0.9; }
  100% { opacity: 0; transform: translateX(-140px) scaleX(1.4); }
}
@keyframes trail-glow {
  from { opacity: 0.55; transform: translateY(-50%) scaleX(0.9); }
  to { opacity: 0.9; transform: translateY(-50%) scaleX(1.05); }
}
@keyframes sparkle {
  0% { opacity: 0; transform: scale(0.2); }
  35% { opacity: 1; transform: scale(var(--scale)); }
  100% { opacity: 0; transform: translate(-34px, -18px) scale(0.15); }
}
@keyframes flame-flicker {
  from { transform: translateX(-120%) scale(0.36, 0.9); }
  to { transform: translateX(-120%) scale(0.48, 1.08); }
}
@keyframes confetti-fall {
  0% { opacity: 0; transform: translateY(-20px) rotate(0deg); }
  12% { opacity: 1; }
  100% { opacity: 0; transform: translateY(72vh) rotate(540deg); }
}
@keyframes sky-glow {
  from { opacity: 0.35; }
  to { opacity: 0.75; }
}

@media (prefers-reduced-motion: reduce) {
  .unit-banner,
  .car-wrap,
  .car,
  .spark,
  .confetti-piece,
  .speed-line,
  .trail,
  .road-line,
  .flame,
  .celebration-sky {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>
