<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import content from '../content/units.json'
import prompts from '../content/prompts.json'
import type { Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useVoiceSetting } from '../composables/useVoiceSetting'
import type { VoiceGender } from '../composables/useVoiceSetting'
import { usePhoneticSetting } from '../composables/usePhoneticSetting'
import { useSpeech } from '../composables/useSpeech'
import SceneBackground from '../components/SceneBackground.vue'

const router = useRouter()
const progress = useProgress()
const units = content.units as Unit[]

const { voice, setVoice } = useVoiceSetting()
const { showPhonetic, setShowPhonetic } = usePhoneticSetting()
const speech = useSpeech()

/** 引导语已不出声，试听句只用于让家长听音色，统一走系统语音 */
const SAMPLE_TEXT = prompts.zh['letter-pick']

const VOICE_OPTIONS: { value: VoiceGender; name: string; desc: string }[] = [
  { value: 'female', name: '女声', desc: '晓伊 · 活泼亲切' },
  { value: 'male', name: '男声', desc: '云希 · 阳光自然' },
]

/** 切换音色并立即试听，家长当场就能听出差别 */
function chooseVoice(next: VoiceGender): void {
  setVoice(next)
  speech.speakSequence([{ text: SAMPLE_TEXT, lang: 'zh' }])
}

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

    <section class="voice-card">
      <div class="set-head">
        <span class="unit-dot" style="background: var(--primary)"></span>
        <h2>朗读音色</h2>
      </div>
      <p class="voice-desc">中文解释用哪种声音读？点一下立即试听。</p>
      <div class="voice-options">
        <button
          v-for="opt in VOICE_OPTIONS"
          :key="opt.value"
          class="voice-btn"
          :class="{ active: voice === opt.value }"
          :aria-pressed="voice === opt.value"
          @click="chooseVoice(opt.value)"
        >
          <span class="voice-name">{{ opt.name }}</span>
          <span class="voice-sub">{{ opt.desc }}</span>
          <span v-if="voice === opt.value" class="voice-check">✓</span>
        </button>
      </div>
    </section>

    <section class="voice-card">
      <div class="set-head">
        <span class="unit-dot" style="background: var(--yellow)"></span>
        <h2>图片音标</h2>
      </div>
      <p class="voice-desc">听音选图页面，图片下方默认不显示音标，打开后会显示出来。</p>
      <label class="set-row phonetic-row">
        <input
          type="checkbox"
          :checked="showPhonetic"
          @change="setShowPhonetic(($event.target as HTMLInputElement).checked)"
        />
        <span class="row-title">显示音标</span>
      </label>
    </section>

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
.settings-page {
  max-width: 860px;
  margin: 0 auto;
  padding-bottom: 80px;
  padding-right: max(var(--page-pad), env(safe-area-inset-right));
  padding-left: max(var(--page-pad), env(safe-area-inset-left));
}
.title { font-size: var(--title-sm); font-weight: 900; color: var(--ink); flex: 1; text-align: center; }
/* 与返回按钮同宽，保证标题真正居中 */
.spacer { width: var(--tap); flex: none; }
.tip {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: clamp(14px, 2vw, 18px) clamp(18px, 2.6vw, 26px);
  font-size: clamp(17px, 2vw, 21px);
  color: var(--ink-soft);
  margin: 8px 0 clamp(20px, 3vw, 28px);
  box-shadow: var(--card-shadow);
}
.set-unit {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  margin: 0 0 clamp(14px, 2vw, 20px);
  padding: clamp(16px, 2.4vw, 20px) clamp(16px, 3vw, 30px);
  box-shadow: var(--card-shadow);
}
/* 音色卡片放在设置页顶部，家长一进来就能调整孩子的朗读声音 */
.voice-card {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  margin: 0 0 clamp(20px, 3vw, 28px);
  padding: clamp(16px, 2.4vw, 20px) clamp(16px, 3vw, 30px);
  box-shadow: var(--card-shadow);
}
.voice-desc {
  font-size: clamp(16px, 1.9vw, 20px);
  color: var(--ink-soft);
  margin: 0 0 clamp(12px, 1.8vw, 16px);
}
/* 卡片内首个设置行不需要分隔线 */
.phonetic-row { border-top: none; padding-top: 0; }
.voice-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(10px, 1.6vw, 16px);
}
.voice-btn {
  position: relative;
  /* 儿童点按区不低于 80px */
  min-height: 80px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 2px;
  padding: 12px 18px;
  border: 3px solid var(--border);
  border-radius: 16px;
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.08s ease;
}
.voice-btn:active { transform: translateY(3px); }
.voice-btn.active {
  border-color: var(--primary);
  background: #f1ffe4;
  box-shadow: 0 4px 0 var(--primary-dark);
}
.voice-name { font-size: clamp(20px, 2.4vw, 26px); font-weight: 900; color: var(--ink); }
.voice-sub { font-size: clamp(14px, 1.6vw, 18px); color: var(--ink-soft); }
.voice-check {
  position: absolute;
  top: 10px;
  right: 14px;
  color: var(--primary);
  font-size: 22px;
  font-weight: 900;
}
.set-unit.planned { opacity: 0.7; }
.set-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.unit-dot { width: 14px; height: 14px; border-radius: 50%; flex: none; }
.set-unit h2 { font-size: var(--h2); font-weight: 900; color: var(--ink); }
.set-row {
  display: flex;
  align-items: center;
  gap: clamp(12px, 2vw, 18px);
  font-size: clamp(18px, 2.2vw, 24px);
  padding: clamp(10px, 1.8vh, 14px) 0;
  border-top: 2px solid #f0f0f0;
  cursor: pointer;
}
.set-row input { width: clamp(26px, 3vw, 32px); height: clamp(26px, 3vw, 32px); accent-color: var(--primary); }
.row-title { font-weight: 700; }
.set-row .row-stars { margin-left: auto; letter-spacing: 2px; color: var(--yellow-dark); font-size: clamp(18px, 2.2vw, 22px); }
.planned-note { font-size: 22px; color: #a0a0a0; padding-top: 6px; }
.reset-btn {
  display: block;
  margin: 36px auto 0;
  padding: 0 40px;
  color: var(--red);
  border-color: var(--red-soft);
}
.reset-btn.danger { background: var(--red); color: #fff; border-color: var(--red); box-shadow: 0 4px 0 var(--red-dark); }
@media (max-width: 599px) {
  .reset-btn { font-size: 24px; padding: 0 28px; }
}
</style>
