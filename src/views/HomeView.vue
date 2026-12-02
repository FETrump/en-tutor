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
      <h1 class="app-title">快乐学英语</h1>
      <span class="star-total">⭐ {{ totalStars }}</span>
      <button class="gear-btn" aria-label="设置" @click="router.push('/settings')">⚙️</button>
    </header>

    <section v-for="unit in units" :key="unit.id" class="unit-block" :class="{ planned: unit.status === 'planned' }">
      <div class="unit-banner" :style="{ background: unit.color }">
        <span>{{ unit.title }}</span>
        <small>{{ unit.status === 'planned' ? '敬请期待' : unit.subtitle }}</small>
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
      <div v-else class="planned-mask">🔒 敬请期待</div>
    </section>
  </div>
</template>

<style scoped>
.map-page { padding-bottom: 80px; }
.map-header {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 24px 40px;
}
.app-title { font-size: 46px; color: #fff; text-shadow: 0 3px 0 rgba(0,0,0,0.15); flex: 1; }
.star-total {
  font-size: 34px;
  background: #fff;
  padding: 8px 28px;
  border-radius: 999px;
  color: #b8860b;
  box-shadow: var(--card-shadow);
}
.gear-btn {
  width: 80px;
  height: 80px;
  border: none;
  border-radius: 50%;
  background: #fff;
  font-size: 36px;
  box-shadow: var(--card-shadow);
  cursor: pointer;
}
.unit-block { margin: 0 auto 56px; max-width: 900px; }
.unit-block.planned { opacity: 0.75; }
.unit-banner {
  border-radius: 24px;
  color: #fff;
  padding: 18px 32px;
  font-size: 36px;
  display: flex;
  align-items: baseline;
  gap: 18px;
  box-shadow: var(--card-shadow);
}
.unit-banner small { font-size: 22px; opacity: 0.95; }
.node-path {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 40px;
  padding-top: 40px;
}
.planned-mask {
  margin-top: 24px;
  background: rgba(255,255,255,0.7);
  border: 4px dashed #b9b9b9;
  border-radius: 24px;
  text-align: center;
  padding: 36px;
  font-size: 30px;
  color: #8a8a8a;
}
</style>
