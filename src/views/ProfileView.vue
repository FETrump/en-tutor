<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { collectPhonicsWords } from '../utils/phonics'
import SceneBackground from '../components/SceneBackground.vue'
import { assetURL } from '../utils/asset'

const router = useRouter()
const progress = useProgress()
const units = (content.units as Unit[]).filter((u) => u.levels.length > 0)

const totalLevels = units.flatMap((u) => u.levels).length
const totalStars = units.flatMap((u) => u.levels).reduce((sum, l) => sum + progress.getStars(l.id), 0)
const doneLevels = units.flatMap((u) => u.levels).filter((l) => progress.getStars(l.id) >= 1).length
/** 单词总量来自现有题库，新增单词后自动更新 */
const wordCount = collectPhonicsWords(content.units as Unit[]).length

/** 每个单元的完成度：已通关关卡数 / 总关卡数 */
const unitStats = computed(() =>
  units.map((unit) => {
    const done = unit.levels.filter((l) => progress.getStars(l.id) >= 1).length
    const stars = unit.levels.reduce((sum, l) => sum + progress.getStars(l.id), 0)
    return {
      id: unit.id,
      title: unit.title,
      color: unit.color,
      icon: unit.icon,
      done,
      total: unit.levels.length,
      stars,
      percent: Math.round((done / unit.levels.length) * 100),
    }
  }),
)

function iconIsImage(icon?: string): boolean {
  return !!icon && icon.startsWith('/')
}
</script>

<template>
  <div class="profile-page">
    <SceneBackground />
    <header class="page-head">
      <h1 class="page-title">我的</h1>
      <p class="page-sub">看看今天收下了多少小星星</p>
    </header>

    <section class="hero-card">
      <span class="avatar">
        <img :src="assetURL('/emoji/trophy.svg')" alt="" draggable="false" />
      </span>
      <div class="hero-text">
        <h2>小小英语家</h2>
        <p>每天一点点，越来越会说</p>
      </div>
      <span class="hero-stars">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.2l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.3 6.1 20.4l1.2-6.6L2.4 9.2l6.7-.9z" fill="currentColor" />
        </svg>
        {{ totalStars }}
      </span>
    </section>

    <section class="stats">
      <div class="stat">
        <span class="stat-num">{{ doneLevels }}<small>/{{ totalLevels }}</small></span>
        <span class="stat-label">通关关卡</span>
      </div>
      <div class="stat">
        <span class="stat-num">{{ totalStars }}</span>
        <span class="stat-label">收集星星</span>
      </div>
      <div class="stat">
        <span class="stat-num">{{ wordCount }}</span>
        <span class="stat-label">单词卡片</span>
      </div>
    </section>

    <section class="unit-list">
      <h2 class="list-title">学习进度</h2>
      <article v-for="unit in unitStats" :key="unit.id" class="unit-row">
        <span class="unit-badge" :style="{ '--unit': unit.color }">
          <img v-if="iconIsImage(unit.icon)" :src="assetURL(unit.icon)" alt="" draggable="false" />
          <span v-else aria-hidden="true">{{ (unit.icon ?? '·').slice(0, 2) }}</span>
        </span>
        <div class="unit-body">
          <div class="unit-line">
            <h3>{{ unit.title }}</h3>
            <span class="unit-done">{{ unit.done }}/{{ unit.total }} 关</span>
          </div>
          <div class="bar" :aria-label="`${unit.title} 完成 ${unit.percent}%`">
            <span class="bar-fill" :style="{ width: `${unit.percent}%` }"></span>
          </div>
        </div>
      </article>
    </section>

    <button class="candy-btn secondary settings-btn" @click="router.push('/settings')">
      <span aria-hidden="true">⚙️</span> 家长设置
    </button>
  </div>
</template>

<style scoped>
.profile-page {
  max-width: 860px;
  margin: 0 auto;
  padding-bottom: calc(var(--tabbar) + env(safe-area-inset-bottom) + 32px);
  padding-right: max(var(--page-pad), env(safe-area-inset-right));
  padding-left: max(var(--page-pad), env(safe-area-inset-left));
}
.page-head { padding: clamp(16px, 3vh, 30px) 6px clamp(14px, 2vh, 20px); }
.page-title { font-size: var(--page-title); font-weight: 900; letter-spacing: -1px; color: var(--ink); }
.page-sub { font-size: clamp(16px, 2vw, 20px); color: var(--ink-soft); margin-top: 2px; }
.hero-card {
  display: flex;
  align-items: center;
  gap: clamp(14px, 2vw, 20px);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 24px;
  padding: clamp(16px, 2.4vw, 24px);
  box-shadow: 0 3px 0 var(--border), 0 10px 24px rgba(60, 60, 60, 0.05);
}
.avatar {
  width: 76px;
  height: 76px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--primary-soft);
  border: 3px solid var(--primary);
}
.avatar img { width: 48px; height: 48px; object-fit: contain; }
.hero-text { flex: 1; min-width: 0; }
.hero-text h2 { font-size: var(--h2); font-weight: 900; color: var(--ink); }
.hero-text p { font-size: clamp(15px, 1.8vw, 19px); color: var(--ink-soft); margin-top: 2px; }
.hero-stars {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  background: var(--bg);
  border: 2px solid var(--border);
  border-radius: 999px;
  padding: 6px 16px;
  font-size: clamp(20px, 2.2vw, 24px);
  font-weight: 900;
  color: #b8860b;
}
.hero-stars svg { width: 22px; height: 22px; color: var(--yellow); }
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(10px, 1.6vw, 16px);
  margin: clamp(16px, 2.4vw, 22px) 0 clamp(22px, 3vw, 30px);
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: clamp(12px, 1.8vw, 18px) 8px;
  box-shadow: var(--card-shadow);
}
.stat-num { font-size: clamp(26px, 3.4vw, 34px); font-weight: 900; color: var(--ink); line-height: 1.1; }
.stat-num small { font-size: 0.5em; color: var(--ink-soft); }
.stat-label { font-size: clamp(14px, 1.6vw, 17px); color: var(--ink-soft); }
.list-title { font-size: var(--h2); font-weight: 900; color: var(--ink); margin-bottom: 10px; }
.unit-row {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: clamp(12px, 1.8vw, 16px) clamp(14px, 2vw, 20px);
  margin-bottom: clamp(10px, 1.5vw, 14px);
  box-shadow: var(--card-shadow);
}
.unit-badge {
  width: 46px;
  height: 46px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: var(--unit);
  color: #fff;
  font-size: 20px;
  font-weight: 900;
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14);
}
.unit-badge img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.94);
  border-radius: 50%;
  padding: 2px;
}
.unit-body { flex: 1; min-width: 0; }
.unit-line { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; }
.unit-line h3 { flex: 1; font-size: clamp(18px, 2.1vw, 22px); font-weight: 900; color: var(--ink); }
.unit-done { font-size: clamp(14px, 1.6vw, 17px); font-weight: 700; color: var(--ink-soft); }
.bar { height: 14px; background: var(--border); border-radius: 999px; overflow: hidden; }
.bar-fill {
  display: block;
  height: 100%;
  background: var(--primary);
  border-radius: 999px;
  transition: width 0.4s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.settings-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: clamp(24px, 3vw, 32px) auto 0;
  padding: 0 36px;
}
@media (max-width: 599px) {
  .avatar { width: 62px; height: 62px; }
  .avatar img { width: 38px; height: 38px; }
  .hero-stars { padding: 4px 12px; }
}
</style>
