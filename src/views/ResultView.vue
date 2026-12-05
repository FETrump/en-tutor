<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import content from '../content/units.json'
import celebration from '../content/celebration.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useAudio } from '../composables/useAudio'
import { useSpeech } from '../composables/useSpeech'
import SceneBackground from '../components/SceneBackground.vue'
import CarCelebration from '../components/CarCelebration.vue'
import { carTier } from '../utils/celebration'

const route = useRoute()
const router = useRouter()
const progress = useProgress()
const audio = useAudio()
const speech = useSpeech()

const units = content.units as Unit[]
const allLevels = units.flatMap((u) => u.levels)
const levelId = String(route.params.id)
const levelIndex = allLevels.findIndex((l) => l.id === levelId)
if (levelIndex < 0) router.replace('/')

const stars = progress.getStars(levelId)
const litCount = ref(0)
const nextLevel = computed(() => (levelIndex >= 0 ? allLevels[levelIndex + 1] : undefined))

/** 当前关卡所属单元与单元通关状态（用于小汽车庆祝动画） */
const currentUnit = units.find((u) => u.levels.some((l) => l.id === levelId))
const completedLevels = allLevels.filter((l) => progress.getStars(l.id) >= 1).length
const unitComplete = currentUnit
  ? currentUnit.levels.every((l) => progress.getStars(l.id) >= 1)
  : false
const celebrationTier = carTier(completedLevels)
const showCar = ref(false)

const timers: number[] = []
function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms))
}

onMounted(() => {
  // 进入结算页立即播报「恭喜闯关成功」，不再等星星动画完成
  speech.speakSequence([{ text: celebration.zh, lang: 'zh' }])
  // 逐颗点亮 + 递增音阶，营造奖励感
  for (let i = 0; i < stars; i++) {
    later(() => {
      litCount.value++
      audio.playStar(i)
    }, 400 * (i + 1))
  }
  // 星星动画结束后再起激励号角
  const base = 400 * stars + 150
  later(() => audio.playFanfare(), base)
  // 整个单元通关时，小汽车从左侧开出庆祝；已通关卡越多，动画等级越高
  if (unitComplete) {
    later(() => { showCar.value = true }, base + 800)
    later(() => { showCar.value = false }, base + 5200)
  }
})

onUnmounted(() => {
  timers.forEach((id) => window.clearTimeout(id))
  speech.cancel()
})

function goNext(): void {
  if (nextLevel.value) router.replace(`/level/${nextLevel.value.id}`)
  else router.replace('/')
}
</script>

<template>
  <div class="result-page">
    <SceneBackground />
    <CarCelebration v-if="showCar" :tier="celebrationTier" :unit-title="currentUnit?.title ?? ''" />
    <div class="result-card">
      <h1 class="done-title">恭喜闯关成功</h1>
      <div class="big-stars">
        <span v-for="i in 3" :key="i" class="big-star" :class="{ lit: i <= litCount }"></span>
      </div>
      <p class="sub">{{ stars >= 3 ? '太棒啦，满星通关！' : '继续加油，你可以拿满星！' }}</p>
      <div class="result-actions">
        <button class="candy-btn secondary home-btn" @click="router.replace('/')">回主页</button>
        <button v-if="nextLevel" class="candy-btn next-btn" @click="goNext">下一关</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.result-page {
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--page-pad);
  padding-bottom: max(var(--page-pad), env(safe-area-inset-bottom));
}
.result-card {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 28px;
  padding: clamp(32px, 5vw, 52px) clamp(24px, 7vw, 76px);
  max-width: 100%;
  text-align: center;
  box-shadow: 0 8px 0 var(--border);
  display: flex;
  flex-direction: column;
  gap: clamp(18px, 3vh, 28px);
}
.done-title { font-size: clamp(24px, 4.8vw, 44px); font-weight: 900; color: var(--ink); }
.big-stars { display: flex; gap: clamp(12px, 3vw, 22px); justify-content: center; }
.big-star {
  display: inline-block;
  width: clamp(64px, 18vw, 88px);
  height: clamp(64px, 18vw, 88px);
  background: #e5e5e5;
  clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
  transform: scale(0.9);
  transition: background 0.25s ease, transform 0.25s ease;
}
.big-star.lit {
  background: var(--yellow);
  transform: scale(1);
  animation: star-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.sub { font-size: clamp(18px, 2.4vw, 26px); color: var(--ink-soft); }
.result-actions { display: flex; flex-wrap: wrap; gap: clamp(12px, 2vw, 24px); justify-content: center; }
.home-btn { padding: 0 clamp(24px, 4vw, 38px); }
.next-btn { padding: 0 clamp(24px, 4vw, 38px); }
/* 手机竖屏：两按钮并排必须收窄，否则 360px 宽会溢出 */
@media (max-width: 599px) {
  .home-btn,
  .next-btn { font-size: 24px; }
}
/* 竖屏平板：空间充裕但卡片过宽，收一点内边距 */
@media (orientation: portrait) and (min-width: 600px) {
  .result-card { padding: 48px 56px; }
}
@keyframes star-pop {
  0% { transform: scale(0.3); }
  60% { transform: scale(1.25); }
  100% { transform: scale(1); }
}
</style>
