<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import SceneBackground from '../components/SceneBackground.vue'

const router = useRouter()
const progress = useProgress()
const units = content.units as Unit[]

// 清空进度需二次确认，防止误触丢失进度
const confirmReset = ref(false)
let confirmTimer = 0

function toggle(levelId: string, done: boolean): void {
  // 手动恢复：勾选时至少补 1 星（满足解锁链），已有更高星则保持不变；取消勾选即清除该关
  if (done) progress.setLevelCompleted(levelId, Math.max(1, progress.getStars(levelId)))
  else progress.clearLevel(levelId)
}

function requestReset(): void {
  if (!confirmReset.value) {
    confirmReset.value = true
    confirmTimer = window.setTimeout(() => { confirmReset.value = false }, 5000)
    return
  }
  window.clearTimeout(confirmTimer)
  progress.resetAll()
  confirmReset.value = false
}
</script>

<template>
  <div class="settings-page">
    <SceneBackground />
    <div class="page-topbar">
      <button class="back-btn" aria-label="返回" @click="router.push('/')">←</button>
      <h1 class="title">家长设置</h1>
      <span class="spacer"></span>
    </div>

    <p class="tip">平板清空缓存导致进度丢失时，在这里把学过的关卡重新勾上即可恢复。</p>

    <section
      v-for="unit in units"
      :key="unit.id"
      class="set-unit"
      :class="{ planned: unit.status === 'planned' }"
    >
      <div class="set-head">
        <span class="unit-dot" :style="{ background: unit.color }"></span>
        <h2>{{ unit.title }}</h2>
      </div>
      <template v-if="unit.levels.length">
        <label v-for="lvl in unit.levels" :key="lvl.id" class="set-row">
          <input
            type="checkbox"
            :checked="progress.getStars(lvl.id) >= 1"
            @change="toggle(lvl.id, ($event.target as HTMLInputElement).checked)"
          />
          <span class="row-title">{{ lvl.title }}</span>
          <span class="row-stars">{{ '★'.repeat(progress.getStars(lvl.id)) }}</span>
        </label>
      </template>
      <p v-else class="planned-note">未解锁单元，敬请期待</p>
    </section>

    <button class="candy-btn secondary reset-btn" :class="{ danger: confirmReset }" @click="requestReset">
      {{ confirmReset ? '再点一次确认清空' : '清空全部进度' }}
    </button>
  </div>
</template>

<style scoped>
.settings-page { max-width: 860px; margin: 0 auto; padding-bottom: 80px; }
.title { font-size: 38px; font-weight: 900; color: var(--ink); flex: 1; text-align: center; }
.spacer { width: 72px; flex: none; }
.tip {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: 18px 26px;
  font-size: 21px;
  color: var(--ink-soft);
  margin: 8px 24px 28px;
  box-shadow: var(--card-shadow);
}
.set-unit {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  margin: 0 24px 20px;
  padding: 20px 30px;
  box-shadow: var(--card-shadow);
}
.set-unit.planned { opacity: 0.7; }
.set-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.unit-dot { width: 14px; height: 14px; border-radius: 50%; flex: none; }
.set-unit h2 { font-size: 28px; font-weight: 900; color: var(--ink); }
.set-row {
  display: flex;
  align-items: center;
  gap: 18px;
  font-size: 24px;
  padding: 14px 0;
  border-top: 2px solid #f0f0f0;
  cursor: pointer;
}
.set-row input { width: 32px; height: 32px; accent-color: var(--primary); }
.row-title { font-weight: 700; }
.set-row .row-stars { margin-left: auto; letter-spacing: 2px; color: var(--yellow-dark); font-size: 22px; }
.planned-note { font-size: 22px; color: #a0a0a0; padding-top: 6px; }
.reset-btn {
  display: block;
  margin: 36px auto 0;
  padding: 0 40px;
  color: var(--red);
  border-color: var(--red-soft);
}
.reset-btn.danger { background: var(--red); color: #fff; border-color: var(--red); box-shadow: 0 4px 0 var(--red-dark); }
</style>
