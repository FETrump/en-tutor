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
import { carTier, cheerForLevel } from '../utils/celebration'
import { assetURL } from '../utils/asset'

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
const nextLevel = computed(() => {
  if (levelIndex < 0 || allLevels.length === 0) return undefined
  return allLevels[levelIndex + 1] ?? allLevels[0]
})
const cheer = cheerForLevel(levelIndex)
const cheerAnim = `cheer-${levelIndex >= 0 ? levelIndex % 3 : 0}`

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
  // 进入结算页立即播报「恭喜闯关成功」
  speech.speakSequence([{ text: celebration.zh, lang: 'zh' }])
  // 卡通人物激励图标弹出后再起激励号角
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
      <div class="cheer-wrap" :class="cheerAnim">
        <span class="cheer-glow"></span>
        <img class="cheer-icon" :src="assetURL(cheer.src)" alt="" draggable="false" />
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
.cheer-wrap {
  position: relative;
  align-self: center;
  display: grid;
  place-items: center;
  width: clamp(120px, 24vw, 176px);
  height: clamp(120px, 24vw, 176px);
}
.cheer-glow {
  position: absolute;
  inset: -18%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 200, 0, 0.38), transparent 68%);
  animation: cheer-glow 2.4s ease-in-out infinite;
}
.cheer-icon {
  position: relative;
  width: 100%;
  height: 100%;
  object-fit: contain;
  animation:
    cheer-pop 0.55s 0.15s cubic-bezier(0.34, 1.56, 0.64, 1) both,
    cheer-float 2.6s 0.8s ease-in-out infinite;
}
.cheer-1 .cheer-icon {
  animation:
    cheer-pop 0.55s 0.15s cubic-bezier(0.34, 1.56, 0.64, 1) both,
    cheer-sway 2.8s 0.8s ease-in-out infinite;
}
.cheer-2 .cheer-icon {
  animation:
    cheer-pop 0.55s 0.15s cubic-bezier(0.34, 1.56, 0.64, 1) both,
    cheer-wiggle 2.2s 0.8s ease-in-out infinite;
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
@keyframes cheer-pop {
  0% { opacity: 0; transform: scale(0.3) rotate(-8deg); }
  60% { opacity: 1; transform: scale(1.12) rotate(3deg); }
  100% { opacity: 1; transform: scale(1) rotate(0); }
}
@keyframes cheer-glow {
  0%, 100% { transform: scale(0.9); opacity: 0.55; }
  50% { transform: scale(1.12); opacity: 1; }
}
@keyframes cheer-float {
  0%, 100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-8px) rotate(2deg); }
}
@keyframes cheer-sway {
  0%, 100% { transform: translateX(0) rotate(-5deg); }
  50% { transform: translateX(8px) rotate(5deg); }
}
@keyframes cheer-wiggle {
  0%, 100% { transform: scale(1) rotate(-3deg); }
  50% { transform: scale(1.06) rotate(3deg); }
}
</style>
