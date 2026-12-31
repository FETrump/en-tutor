<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useScrollRestore } from '../composables/useScrollRestore'
import SceneBackground from '../components/SceneBackground.vue'
import LevelNode from '../components/LevelNode.vue'
import { assetURL } from '../utils/asset'
import { decorForUnit } from '../utils/celebration'

const router = useRouter()
const progress = useProgress()
useScrollRestore()
const units = content.units as Unit[]
const allLevels = units.flatMap((u) => u.levels)

/** 总星数：地图顶部展示收集感 */
const totalStars = allLevels.reduce((sum, l) => sum + progress.getStars(l.id), 0)

/** 全部关卡至少 1 星后开启循环复习：最后一关之后重新展示第一关 */
const courseComplete = computed(
  () => allLevels.length > 0 && allLevels.every((l) => progress.getStars(l.id) >= 1),
)
const extraCycles = ref(0)
const cycles = computed(() => (courseComplete.value ? 2 + extraCycles.value : 1))
const visibleUnits = computed(() => {
  const list: { key: string; unit: Unit; decorSeed: number }[] = []
  for (let cycle = 0; cycle < cycles.value; cycle++) {
    units.forEach((unit, unitIndex) => {
      list.push({
        key: `${cycle}-${unit.id}`,
        unit,
        decorSeed: cycle * units.length + unitIndex,
      })
    })
  }
  return list
})

function onScroll(): void {
  if (!courseComplete.value) return
  const doc = document.documentElement
  if (window.innerHeight + window.scrollY >= doc.scrollHeight - 400) extraCycles.value += 1
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

function open(levelId: string): void {
  router.push(`/level/${levelId}`)
}

/** 图标以 / 开头视为本地图片，其余按短文本渲染 */
function iconIsImage(icon?: string): boolean {
  return !!icon && icon.startsWith('/')
}

/**
 * 蜿蜒小路：横向位置用正弦错位，纵向按关卡序号均分容器高度。
 * 节点与 SVG 路线共用这两个函数，保证线和圆钮永远对齐。
 */
function nodeX(i: number): number {
  return 50 + Math.sin((i * Math.PI) / 2 + 0.9) * 20
}

function nodeTop(i: number, total: number): number {
  return ((i + 0.5) / total) * 100
}

/** 装饰数量随关卡数收缩，短单元不堆满图标 */
function decorCount(levelCount: number): number {
  if (levelCount <= 2) return 2
  if (levelCount <= 4) return 3
  return 4
}

/** 装饰沿道路上下均匀分布，避免挤在一起 */
function decorTop(index: number, count: number): string {
  return `${((index + 0.3) / count) * 100}%`
}

/** 竖直切线三次贝塞尔：节点之间自然弯曲，形成多邻国式小路 */
function trailPath(total: number): string {
  let d = ''
  for (let i = 0; i < total; i++) {
    const x = nodeX(i)
    const y = nodeTop(i, total)
    if (i === 0) {
      d = `M ${x.toFixed(2)} ${y.toFixed(2)}`
      continue
    }
    const mid = (nodeTop(i - 1, total) + y) / 2
    d +=
      ` C ${nodeX(i - 1).toFixed(2)} ${mid.toFixed(2)},` +
      ` ${x.toFixed(2)} ${mid.toFixed(2)}, ${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return d
}
</script>

<template>
  <div class="map-page">
    <SceneBackground />
    <header class="map-header">
      <div class="brand">
        <h1 class="app-title">快乐学英语</h1>
        <p class="app-sub">每天几分钟，轻松闯一关</p>
      </div>
      <span class="star-total">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.2l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.3 6.1 20.4l1.2-6.6L2.4 9.2l6.7-.9z" fill="currentColor" />
        </svg>
        {{ totalStars }}
      </span>
      <button class="gear-btn" aria-label="设置" @click="router.push('/settings')">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </header>

    <section
      v-for="entry in visibleUnits"
      :key="entry.key"
      class="unit-card"
      :class="{ planned: entry.unit.status === 'planned' }"
    >
      <div class="unit-head">
        <span v-if="entry.unit.icon" class="unit-badge" :style="{ '--unit': entry.unit.color }">
          <img
            v-if="iconIsImage(entry.unit.icon)"
            class="unit-badge-img"
            :src="assetURL(entry.unit.icon)"
            alt=""
            draggable="false"
          />
          <span v-else class="unit-badge-text" aria-hidden="true">{{ entry.unit.icon.slice(0, 2) }}</span>
        </span>
        <span v-else class="unit-dot" :style="{ background: entry.unit.color }"></span>
        <div class="unit-meta">
          <h2>{{ entry.unit.title }}</h2>
          <p>{{ entry.unit.status === 'planned' ? '敬请期待' : entry.unit.subtitle }}</p>
        </div>
        <span v-if="entry.unit.levels.length" class="unit-count">{{ entry.unit.levels.length }} 关</span>
      </div>

      <div
        v-if="entry.unit.levels.length"
        class="node-path"
        :style="{ '--n': entry.unit.levels.length }"
      >
        <span
          v-for="(decor, decorIndex) in decorForUnit(entry.decorSeed, decorCount(entry.unit.levels.length))"
          :key="decor.kind"
          class="path-decor"
          :class="[`slot-${decorIndex}`, decor.kind]"
          :style="{ top: decorTop(decorIndex, decorCount(entry.unit.levels.length)) }"
          aria-hidden="true"
        >
          <img :src="assetURL(decor.src)" alt="" draggable="false" />
        </span>
        <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="trail-road" :d="trailPath(entry.unit.levels.length)" />
          <path class="trail-steps" :d="trailPath(entry.unit.levels.length)" />
        </svg>
        <LevelNode
          v-for="(lvl, i) in entry.unit.levels"
          :key="lvl.id"
          class="slot"
          :style="{ '--x': nodeX(i), '--p': nodeTop(i, entry.unit.levels.length) }"
          :level-id="lvl.id"
          :title="lvl.title"
          :icon="lvl.icon"
          :unit-color="entry.unit.color"
          :stars="progress.getStars(lvl.id)"
          :unlocked="progress.isUnlocked(lvl.id)"
          @open="open"
        />
      </div>
      <div v-else class="planned-mask">新的冒险正在准备中</div>
    </section>
  </div>
</template>

<style scoped>
.map-page {
  max-width: 860px;
  margin: 0 auto;
  /* 安全区取较大值：刘海屏竖屏也不贴边 */
  /* 底部固定导航占位，最后一个单元不会被 tabbar 遮住 */
  padding-bottom: calc(var(--tabbar) + env(safe-area-inset-bottom) + 24px);
  padding-right: max(var(--page-pad), env(safe-area-inset-right));
  padding-left: max(var(--page-pad), env(safe-area-inset-left));
}
.map-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: clamp(12px, 2vw, 20px);
  padding: clamp(16px, 3vh, 30px) 6px 22px;
}
.brand { flex: 1; min-width: 0; }
.app-title {
  font-size: var(--page-title);
  font-weight: 900;
  letter-spacing: -1px;
  color: var(--ink);
}
.app-sub { font-size: clamp(16px, 2vw, 20px); color: var(--ink-soft); margin-top: 4px; }
.star-total {
  display: flex;
  align-items: center;
  gap: clamp(4px, 1vw, 8px);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 999px;
  padding: clamp(6px, 1vw, 10px) clamp(14px, 2vw, 20px);
  font-size: clamp(20px, 2.2vw, 24px);
  font-weight: 900;
  color: #b8860b;
  box-shadow: var(--card-shadow);
}
.star-total svg { width: clamp(20px, 2.2vw, 24px); height: clamp(20px, 2.2vw, 24px); color: var(--yellow); }
.gear-btn {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  background: var(--surface);
  border: 2px solid var(--border);
  color: var(--ink-soft);
  box-shadow: 0 4px 0 var(--border);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.gear-btn:active { transform: translateY(4px); box-shadow: none; }
.gear-btn svg { width: 30px; height: 30px; }
.unit-card {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 24px;
  padding: clamp(16px, 2.5vw, 24px) clamp(16px, 2.5vw, 24px) clamp(24px, 3vw, 32px);
  margin-bottom: clamp(18px, 2.5vw, 28px);
  box-shadow: 0 3px 0 var(--border), 0 10px 24px rgba(60, 60, 60, 0.05);
}
.unit-card.planned { opacity: 0.72; }
.unit-head { display: flex; align-items: center; gap: 16px; }
/* 单元标记：有图标时用彩色徽章 + 白色内圈，planned 单元保留色点 */
.unit-badge {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--unit);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--unit) 62%, #ffffff) 0%,
    var(--unit) 100%
  );
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14), 0 3px 0 rgba(0, 0, 0, 0.08);
}
.unit-badge-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.94);
  border-radius: 50%;
  padding: 2px;
}
.unit-badge-text { font-size: 24px; font-weight: 900; color: #ffffff; }
.unit-dot {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  flex: none;
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14), 0 3px 0 rgba(0, 0, 0, 0.08);
}
.unit-meta { flex: 1; min-width: 0; }
.unit-meta h2 { font-size: var(--h2); font-weight: 900; color: var(--ink); }
.unit-meta p { font-size: clamp(16px, 1.8vw, 19px); color: var(--ink-soft); margin-top: 2px; }
.unit-count {
  font-size: clamp(15px, 1.7vw, 18px);
  font-weight: 700;
  color: var(--ink-soft);
  background: var(--bg);
  border: 2px solid var(--border);
  border-radius: 999px;
  padding: 4px 12px;
}
/* 关卡小路：高度随关卡数增长，节点用百分比定位，路线用同坐标的 SVG 曲线 */
.node-path {
  --row: clamp(148px, 16.5vh, 176px);
  position: relative;
  height: calc(var(--n) * var(--row));
  margin-top: clamp(12px, 2vh, 20px);
}
/* 道路两侧载具装饰：循环漂浮，位于节点之下且不拦截点击 */
.path-decor {
  position: absolute;
  z-index: 0;
  width: calc(var(--node) * 0.75);
  height: calc(var(--node) * 0.75);
  pointer-events: none;
  opacity: 0.9;
  animation: decor-float 4.2s ease-in-out infinite;
}
.path-decor img {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform-origin: center;
}
.path-decor::before,
.path-decor::after {
  content: '';
  position: absolute;
  pointer-events: none;
}
.path-decor.slot-0 { left: 2%; }
.path-decor.slot-1 { right: 3%; animation: decor-sway 4.8s ease-in-out infinite; }
.path-decor.slot-2 { left: 4%; animation: decor-drift 5.2s ease-in-out infinite; }
.path-decor.slot-3 { right: 2%; animation: decor-bob 4.6s ease-in-out infinite; }

/* 直升机：悬停晃动 + 顶部螺旋桨旋转 */
.path-decor.helicopter img { animation: heli-hover 1.3s ease-in-out infinite; }
.path-decor.helicopter::before {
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
  z-index: 2;
  animation: rotor-spin 0.22s linear infinite;
}
.path-decor.helicopter::after {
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
  z-index: 1;
  animation: rotor-disc 0.22s linear infinite;
}
@keyframes heli-hover {
  0%, 100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-4px) rotate(2deg); }
}
@keyframes rotor-spin {
  0%, 100% { transform: translateX(-50%) scaleX(1); }
  50% { transform: translateX(-50%) scaleX(0.18); }
}
@keyframes rotor-disc {
  0%, 100% { transform: translateX(-50%) scaleX(1); opacity: 0.75; }
  50% { transform: translateX(-50%) scaleX(0.88) scaleY(1.15); opacity: 0.45; }
}

/* 火箭：尾部喷火 + 烟雾 + 发射升空感 */
.path-decor.rocket { animation: decor-rocket-launch 2.2s ease-in-out infinite; }
.path-decor.rocket img { animation: rocket-vibe 0.16s ease-in-out infinite alternate; }
.path-decor.rocket::after {
  left: 50%;
  bottom: 2%;
  width: 30%;
  height: 38%;
  border-radius: 50% 50% 40% 40%;
  background: radial-gradient(circle at 50% 20%, #fff8b0 0 22%, #ffc800 40%, #ff7a00 68%, transparent 75%);
  filter: blur(0.6px);
  transform: translateX(-50%);
  transform-origin: top center;
  z-index: 0;
  animation: rocket-decor-flame 0.12s ease-in-out infinite alternate;
}
.path-decor.rocket::before {
  left: 50%;
  bottom: -10%;
  width: 40%;
  height: 26%;
  background:
    radial-gradient(circle at 35% 50%, rgba(255, 255, 255, 0.85) 0 18%, transparent 24%),
    radial-gradient(circle at 65% 60%, rgba(230, 230, 230, 0.8) 0 16%, transparent 22%);
  opacity: 0;
  transform: translateX(-50%);
  z-index: 0;
  animation: rocket-decor-smoke 0.9s ease-out infinite;
}
@keyframes decor-rocket-launch {
  0%, 100% { transform: translateY(4px) rotate(-2deg); }
  50% { transform: translateY(-10px) rotate(2deg); }
}
@keyframes rocket-vibe {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-2px) rotate(1deg); }
}
@keyframes rocket-decor-flame {
  from { transform: translateX(-50%) scaleY(0.75) scaleX(0.9); opacity: 0.85; }
  to { transform: translateX(-50%) scaleY(1.15) scaleX(1.05); opacity: 1; }
}
@keyframes rocket-decor-smoke {
  0% { opacity: 0; transform: translate(-50%, 0) scale(0.6); }
  30% { opacity: 0.9; }
  100% { opacity: 0; transform: translate(-50%, 28px) scale(1.1); }
}

/* 飞机：俯仰飞行 + 尾迹 */
.path-decor.plane img { animation: plane-bank 1.6s ease-in-out infinite; }
.path-decor.plane::after {
  right: 78%;
  top: 48%;
  width: 45%;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.95));
  animation: plane-trail 0.9s linear infinite;
}
@keyframes plane-bank {
  0%, 100% { transform: translateY(0) rotate(-4deg); }
  50% { transform: translateY(-5px) rotate(4deg); }
}
@keyframes plane-trail {
  from { opacity: 0; transform: translateX(10px) scaleX(0.4); }
  40% { opacity: 0.9; }
  to { opacity: 0; transform: translateX(-14px) scaleX(1.1); }
}

/* 轮船 / 航母 / 小船：随浪摇摆 + 水波 */
.path-decor.ship img,
.path-decor.carrier img,
.path-decor.boat img { animation: ship-rock 1.7s ease-in-out infinite; }
.path-decor.ship::after,
.path-decor.carrier::after,
.path-decor.boat::after {
  left: 5%;
  right: 5%;
  bottom: 2%;
  height: 7%;
  border-radius: 50%;
  border-top: 2px solid rgba(28, 176, 246, 0.65);
  animation: wave-ripple 1.4s ease-in-out infinite;
}
@keyframes ship-rock {
  0%, 100% { transform: rotate(-3deg) translateY(0); }
  50% { transform: rotate(3deg) translateY(-3px); }
}
@keyframes wave-ripple {
  0%, 100% { transform: scaleX(0.85); opacity: 0.4; }
  50% { transform: scaleX(1.08); opacity: 0.9; }
}

/* 火车：车身轻晃 + 蒸汽 */
.path-decor.train img { animation: train-chug 0.5s ease-in-out infinite alternate; }
.path-decor.train::before {
  right: 8%;
  top: 10%;
  width: 26%;
  height: 22%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.9) 0 35%, transparent 40%);
  opacity: 0;
  animation: train-smoke 1.1s ease-out infinite;
}
@keyframes train-chug {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-2px) rotate(1deg); }
}
@keyframes train-smoke {
  0% { opacity: 0; transform: translate(0, 0) scale(0.5); }
  35% { opacity: 0.85; }
  100% { opacity: 0; transform: translate(8px, -18px) scale(1.25); }
}

/* 汽车 / 出租车 / 卡车 / 公交车 / 坦克：颠簸 + 地面阴影 */
.path-decor.car img,
.path-decor.taxi img,
.path-decor.truck img,
.path-decor.bus img,
.path-decor.tank img { animation: vehicle-bump 0.42s ease-in-out infinite alternate; }
.path-decor.car::after,
.path-decor.taxi::after,
.path-decor.truck::after,
.path-decor.bus::after,
.path-decor.tank::after {
  left: 6%;
  right: 6%;
  bottom: 2%;
  height: 4%;
  border-radius: 999px;
  background: radial-gradient(ellipse, rgba(120, 120, 120, 0.34), transparent 70%);
  animation: vehicle-dust 0.6s ease-in-out infinite alternate;
}
@keyframes vehicle-bump {
  from { transform: translateY(0) rotate(-1deg); }
  to { transform: translateY(-2px) rotate(1deg); }
}
@keyframes vehicle-dust {
  from { opacity: 0.25; transform: scaleX(0.8); }
  to { opacity: 0.7; transform: scaleX(1.1); }
}

/* 自行车：左右轻摆 */
.path-decor.bike img { animation: bike-wobble 0.9s ease-in-out infinite; }
@keyframes bike-wobble {
  0%, 100% { transform: rotate(-5deg) translateY(0); }
  50% { transform: rotate(5deg) translateY(-3px); }
}
@keyframes decor-float {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-10px) rotate(3deg); }
}
@keyframes decor-sway {
  0%, 100% { transform: translateX(0) rotate(-4deg); }
  50% { transform: translateX(8px) rotate(4deg); }
}
@keyframes decor-drift {
  0%, 100% { transform: translate(0, 0) rotate(2deg); }
  50% { transform: translate(-6px, -12px) rotate(-3deg); }
}
@keyframes decor-bob {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-8px) scale(1.05); }
}
@media (prefers-reduced-motion: reduce) {
  .path-decor,
  .path-decor img,
  .path-decor::before,
  .path-decor::after { animation: none !important; }
}
.trail {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.trail path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  /* 非等比拉伸下仍保持线宽，路线不会被压扁 */
  vector-effect: non-scaling-stroke;
}
.trail-road { stroke: #eef6e4; stroke-width: 26; }
.trail-steps { stroke: #cbe3ae; stroke-width: 5; stroke-dasharray: 0 2.4; }
/* 子组件根节点：圆心对齐到路线上的百分比坐标 */
.slot {
  position: absolute;
  top: calc(var(--p) * 1%);
  left: calc(var(--x) * 1%);
  transform: translate(-50%, calc(var(--node) / -2));
  z-index: 1;
}
.planned-mask {
  margin-top: 18px;
  border: 2px dashed var(--border);
  border-radius: 16px;
  text-align: center;
  padding: clamp(24px, 3vw, 34px);
  font-size: clamp(18px, 2vw, 22px);
  color: #a0a0a0;
}
/* 手机竖屏：副标题占位太贵，直接隐藏，保留标题 + 星标 + 设置 */
@media (max-width: 599px) {
  .app-sub { display: none; }
}
</style>
