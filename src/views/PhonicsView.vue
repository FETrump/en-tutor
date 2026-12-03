<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import prompts from '../content/prompts.json'
import phonemesFile from '../content/phonemes.json'
import type { Phoneme, PhonemeGroup } from '../types/content'
import { collectPhonemes } from '../utils/phonics'
import { useSpeech } from '../composables/useSpeech'
import SceneBackground from '../components/SceneBackground.vue'

/** 音标数据按元音/辅音分好组，顺序即页面展示顺序 */
const groups = phonemesFile.groups as PhonemeGroup[]
const total = collectPhonemes(groups).length

const speech = useSpeech()
/** 本页的朗读发起者：只有本页卡片播动画，不影响其他页面的喇叭 */
const owner = {}
const playingIpa = ref('')
const playing = computed(() => Boolean(speech.speaking?.value) && speech.source?.value === owner)
watch(playing, (on) => { if (!on) playingIpa.value = '' })

/** 点整张卡片直接朗读这个音标本身，不读单词 */
function read(symbol: Phoneme): void {
  if (speech.speakSequence([{ text: symbol.say }], owner)) playingIpa.value = symbol.ipa
}

onUnmounted(() => speech.cancel())
</script>

<template>
  <div class="phonics-page">
    <SceneBackground />
    <header class="page-head">
      <div class="head-badge" aria-hidden="true">æ</div>
      <div class="head-text">
        <h1 class="page-title">音标乐园</h1>
        <p class="page-sub">{{ total }} 个国际音标，点一点听发音</p>
      </div>
    </header>

    <!-- 英文引导语后紧跟中文解释，成对取自 prompts.json -->
    <div class="hint-card">
      <p class="hint-en">{{ prompts.en.phonics }}</p>
      <p class="hint-zh">{{ prompts.zh.phonics }}</p>
    </div>

    <section v-for="group in groups" :key="group.key" class="sound-group">
      <h2 class="group-head">
        <span class="group-title">{{ group.title }}</span>
        <span class="group-count">{{ group.symbols.length }} 个</span>
      </h2>
      <div class="sound-grid">
        <button
          v-for="symbol in group.symbols"
          :key="symbol.ipa"
          class="sound-card"
          :class="{ playing: playing && playingIpa === symbol.ipa }"
          :aria-label="`朗读音标 ${symbol.ipa}`"
          @click="read(symbol)"
        >
          <svg class="sound-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l4.6 3.6a1 1 0 0 0 1.6-.8V5.2a1 1 0 0 0-1.6-.8L8 8H5.5A1.5 1.5 0 0 0 4 9.5z" fill="currentColor" />
            <path d="M16.2 8.4a5 5 0 0 1 0 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M18.8 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          <span class="sound-ipa">/{{ symbol.ipa }}/</span>
          <span class="sound-tip">{{ symbol.tip }}</span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.phonics-page {
  max-width: 900px;
  margin: 0 auto;
  /* tabbar 是 fixed 的，内容底部必须让出它的高度 + 安全区 */
  padding-bottom: calc(var(--tabbar) + env(safe-area-inset-bottom) + 32px);
  padding-right: max(var(--page-pad), env(safe-area-inset-right));
  padding-left: max(var(--page-pad), env(safe-area-inset-left));
}
.page-head {
  display: flex;
  align-items: center;
  gap: clamp(12px, 2vw, 18px);
  padding: clamp(16px, 3vh, 30px) 6px clamp(14px, 2vh, 20px);
}
.head-badge {
  width: 58px;
  height: 58px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: linear-gradient(180deg, #7fd7ff 0%, var(--blue) 100%);
  color: #fff;
  font-family: "Segoe UI", "Noto Sans", "Helvetica Neue", Arial, sans-serif;
  font-size: 30px;
  font-weight: 700;
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14), 0 3px 0 rgba(0, 0, 0, 0.08);
}
.page-title { font-size: var(--page-title); font-weight: 900; letter-spacing: -1px; color: var(--ink); }
.page-sub { font-size: clamp(16px, 2vw, 20px); color: var(--ink-soft); margin-top: 2px; }
.hint-card {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: clamp(12px, 1.8vw, 16px) clamp(16px, 2.4vw, 22px);
  margin: 0 0 clamp(18px, 2.5vw, 26px);
  box-shadow: var(--card-shadow);
}
.hint-en { font-size: clamp(17px, 2vw, 21px); font-weight: 800; color: var(--blue-dark); }
.hint-zh { font-size: clamp(17px, 2vw, 21px); color: var(--ink-soft); margin-top: 2px; }
.sound-group { margin-bottom: clamp(20px, 2.6vw, 28px); }
.group-head { display: flex; align-items: center; gap: 12px; margin-bottom: clamp(10px, 1.5vw, 14px); }
.group-title {
  padding: 8px 18px;
  border-radius: 12px;
  background: var(--primary);
  color: #fff;
  font-size: clamp(18px, 2.1vw, 22px);
  font-weight: 900;
  box-shadow: 0 3px 0 var(--primary-dark);
}
.group-count { font-size: clamp(15px, 1.7vw, 18px); font-weight: 700; color: var(--ink-soft); }
.sound-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(178px, 1fr));
  gap: clamp(10px, 1.6vw, 16px);
}
.sound-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 168px;
  padding: clamp(12px, 1.6vw, 16px) clamp(8px, 1vw, 12px);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  font-family: inherit;
  cursor: pointer;
  box-shadow: 0 4px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.12s ease, background 0.12s ease;
}
.sound-card:active { transform: translateY(4px); box-shadow: none; }
/* 正在朗读：绿色描边 + 浅绿底，和答题页的“正在播放”语言一致 */
.sound-card.playing {
  border-color: var(--primary);
  background: #f4fff0;
  box-shadow: 0 4px 0 var(--primary-dark);
}
/* IPA 扩展字符较多，显式给覆盖较全的字体栈，避免设备回退成方框 */
.sound-ipa {
  font-family: "Segoe UI", "Noto Sans", "Helvetica Neue", Arial, sans-serif;
  font-size: clamp(34px, 4.4vw, 46px);
  font-weight: 700;
  line-height: 1.1;
  color: var(--ink);
}
/* 喇叭固定在卡片右上角，只提示“可以点”，不抢音标符号的视觉重心 */
.sound-icon {
  position: absolute;
  top: 10px;
  right: 12px;
  width: 20px;
  height: 20px;
  color: var(--border);
  transition: color 0.12s ease;
}
.sound-card.playing .sound-icon { color: var(--primary); animation: phonics-pulse 0.7s ease-in-out infinite; transform-origin: center; }
.sound-tip {
  font-size: clamp(12px, 1.4vw, 14px);
  line-height: 1.45;
  color: var(--ink-soft);
  text-align: center;
}
@keyframes phonics-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.25); }
}
@media (prefers-reduced-motion: reduce) {
  .sound-card.playing .sound-icon { animation: none; }
}
@media (max-width: 599px) {
  .page-head { padding-top: 18px; }
  .head-badge { width: 48px; height: 48px; border-radius: 14px; font-size: 24px; }
  .sound-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sound-card { min-height: 148px; }
}
</style>
