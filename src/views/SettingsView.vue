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

    <section v-for="unit in units" :key="unit.id" class="set-unit" :class="{ planned: unit.status === 'planned' }">
      <h2 :style="{ color: unit.color }">{{ unit.title }}</h2>
      <template v-if="unit.levels.length">
        <label v-for="lvl in unit.levels" :key="lvl.id" class="set-row">
          <input
            type="checkbox"
            :checked="progress.getStars(lvl.id) >= 1"
            @change="toggle(lvl.id, ($event.target as HTMLInputElement).checked)"
          />
          <span>{{ lvl.title }}</span>
          <span class="row-stars">{{ '⭐'.repeat(progress.getStars(lvl.id)) }}</span>
        </label>
      </template>
      <p v-else class="planned-note">未解锁单元，敬请期待</p>
    </section>

    <button class="candy-btn reset-btn" :class="{ danger: confirmReset }" @click="requestReset">
      {{ confirmReset ? '再点一次确认清空' : '清空全部进度' }}
    </button>
  </div>
</template>

<style scoped>
.settings-page { max-width: 860px; margin: 0 auto; padding-bottom: 80px; }
.title { font-size: 42px; color: #fff; text-shadow: 0 3px 0 rgba(0,0,0,0.15); flex: 1; text-align: center; }
.spacer { width: 80px; }
.tip {
  background: rgba(255,255,255,0.9);
  border-radius: 20px;
  padding: 18px 28px;
  font-size: 24px;
  color: #6b5b50;
  margin: 0 32px 32px;
}
.set-unit {
  background: rgba(255,255,255,0.92);
  border-radius: 28px;
  margin: 0 32px 28px;
  padding: 24px 36px;
}
.set-unit.planned { opacity: 0.7; }
.set-unit h2 { font-size: 32px; margin-bottom: 14px; }
.set-row {
  display: flex;
  align-items: center;
  gap: 20px;
  font-size: 28px;
  padding: 14px 0;
  border-top: 2px solid #f0ece7;
  cursor: pointer;
}
.set-row input { width: 36px; height: 36px; accent-color: var(--candy-green); }
.set-row .row-stars { margin-left: auto; letter-spacing: 3px; }
.planned-note { font-size: 26px; color: #9a9a9a; }
.reset-btn {
  display: block;
  margin: 40px auto 0;
  background: #fff;
  color: #d24b4b;
  padding: 0 44px;
}
.reset-btn.danger { background: #d24b4b; color: #fff; }
</style>
