<script setup lang="ts">
import { useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import SceneBackground from '../components/SceneBackground.vue'
import LevelNode from '../components/LevelNode.vue'

const router = useRouter()
const progress = useProgress()
const units = content.units as Unit[]

/** 总星数：地图顶部展示收集感 */
const totalStars = units.flatMap((u) => u.levels).reduce((sum, l) => sum + progress.getStars(l.id), 0)

function open(levelId: string): void {
  router.push(`/level/${levelId}`)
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
      v-for="unit in units"
      :key="unit.id"
      class="unit-card"
      :class="{ planned: unit.status === 'planned' }"
    >
      <div class="unit-head">
        <span class="unit-dot" :style="{ background: unit.color }"></span>
        <div class="unit-meta">
          <h2>{{ unit.title }}</h2>
          <p>{{ unit.status === 'planned' ? '敬请期待' : unit.subtitle }}</p>
        </div>
        <span v-if="unit.levels.length" class="unit-count">{{ unit.levels.length }} 关</span>
      </div>

      <div v-if="unit.levels.length" class="node-path">
        <LevelNode
          v-for="lvl in unit.levels"
          :key="lvl.id"
          :level-id="lvl.id"
          :title="lvl.title"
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
  padding-right: max(var(--page-pad), env(safe-area-inset-right));
  padding-bottom: 80px;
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
  box-shadow: var(--card-shadow);
}
.unit-card.planned { opacity: 0.72; }
.unit-head { display: flex; align-items: center; gap: 16px; }
.unit-dot { width: 16px; height: 16px; border-radius: 50%; flex: none; }
.unit-meta { flex: 1; min-width: 0; }
.unit-meta h2 { font-size: var(--h2); font-weight: 900; color: var(--ink); }
.unit-meta p { font-size: clamp(16px, 1.8vw, 19px); color: var(--ink-soft); margin-top: 2px; }
.unit-count {
  font-size: clamp(15px, 1.7vw, 18px);
  font-weight: 700;
  color: var(--ink-soft);
  background: var(--bg);
  border-radius: 999px;
  padding: 4px 10px;
}
.node-path {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(18px, 2.5vh, 26px);
  padding: clamp(20px, 3vh, 30px) 0 6px;
}
/* 纵向虚线路径，节点覆盖在线上形成多邻国式闯关路线 */
.node-path::before {
  content: '';
  position: absolute;
  top: 18px;
  bottom: 18px;
  left: 50%;
  border-left: 4px dashed #dcdcdc;
  transform: translateX(-2px);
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
