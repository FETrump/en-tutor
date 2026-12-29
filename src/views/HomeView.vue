<script setup lang="ts">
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

/** 总星数：地图顶部展示收集感 */
const totalStars = units.flatMap((u) => u.levels).reduce((sum, l) => sum + progress.getStars(l.id), 0)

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
      v-for="(unit, unitIndex) in units"
      :key="unit.id"
      class="unit-card"
      :class="{ planned: unit.status === 'planned' }"
    >
      <div class="unit-head">
        <span v-if="unit.icon" class="unit-badge" :style="{ '--unit': unit.color }">
          <img
            v-if="iconIsImage(unit.icon)"
            class="unit-badge-img"
            :src="assetURL(unit.icon)"
            alt=""
            draggable="false"
          />
          <span v-else class="unit-badge-text" aria-hidden="true">{{ unit.icon.slice(0, 2) }}</span>
        </span>
        <span v-else class="unit-dot" :style="{ background: unit.color }"></span>
        <div class="unit-meta">
          <h2>{{ unit.title }}</h2>
          <p>{{ unit.status === 'planned' ? '敬请期待' : unit.subtitle }}</p>
        </div>
        <span v-if="unit.levels.length" class="unit-count">{{ unit.levels.length }} 关</span>
      </div>

      <div
        v-if="unit.levels.length"
        class="node-path"
        :style="{ '--n': unit.levels.length }"
      >
        <span
          v-for="(decor, decorIndex) in decorForUnit(unitIndex)"
          :key="decor.kind"
          class="path-decor"
          :class="[`slot-${decorIndex}`, decor.kind]"
          aria-hidden="true"
        >
          <img :src="assetURL(decor.src)" alt="" draggable="false" />
        </span>
        <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="trail-road" :d="trailPath(unit.levels.length)" />
          <path class="trail-steps" :d="trailPath(unit.levels.length)" />
        </svg>
        <LevelNode
          v-for="(lvl, i) in unit.levels"
          :key="lvl.id"
          class="slot"
          :style="{ '--x': nodeX(i), '--p': nodeTop(i, unit.levels.length) }"
          :level-id="lvl.id"
          :title="lvl.title"
          :icon="lvl.icon"
          :unit-color="unit.color"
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
  width: clamp(40px, 5vw, 64px);
  height: clamp(40px, 5vw, 64px);
  pointer-events: none;
  opacity: 0.9;
  animation: decor-float 4.2s ease-in-out infinite;
}
.path-decor img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.path-decor.slot-1 { animation-delay: -1.4s; }
.path-decor.slot-2 { animation-delay: -2.6s; }
.path-decor.slot-0 { left: 2%; top: 14%; }
.path-decor.slot-1 { right: 3%; top: 44%; }
.path-decor.slot-2 { left: 4%; bottom: 10%; }
@keyframes decor-float {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-10px) rotate(3deg); }
}
@media (prefers-reduced-motion: reduce) {
  .path-decor { animation: none; }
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
