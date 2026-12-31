<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AnswerStatus, ImagePickQuestion } from '../types/content'
import { shuffle } from '../utils/shuffle'
import { useSpeech } from '../composables/useSpeech'
import { usePhoneticSetting } from '../composables/usePhoneticSetting'
import { assetURL } from '../utils/asset'
import SpeakerIcon from './SpeakerIcon.vue'

const props = withDefaults(
  defineProps<{
    question: ImagePickQuestion
    disabled: boolean
    picked?: string | null
    status?: AnswerStatus
  }>(),
  { picked: null, status: 'idle' },
)
const emit = defineEmits<{ select: [word: string] }>()
const speech = useSpeech()
// 音标默认隐藏，家长可在设置页打开
const { showPhonetic } = usePhoneticSetting()

// 卡片每次进题重新打乱，避免孩子记住位置
const options = computed(() => shuffle(props.question.options))
// 正在朗读的单词 + 播放归属：只有本组件发起的播放才让卡片喇叭动，
// 避免点音标时上方大喇叭也跟着动
const playingWord = ref('')
const owner = {}
const playing = computed(() => Boolean(speech.speaking?.value) && speech.source?.value === owner)
watch(playing, (on) => { if (!on) playingWord.value = '' })

// 点击只记录选择，是否答对由底部「检查」按钮统一裁决
function choose(word: string): void {
  if (props.disabled) return
  emit('select', word)
}

/** 点击卡片上的音标标签，只朗读该单词，不触发选中 */
function readWord(word: string): void {
  if (props.disabled) return
  if (speech.speakSequence([{ text: word }], owner)) playingWord.value = word
}
</script>

<template>
  <div class="image-grid">
    <div v-for="opt in options" :key="opt.word" class="image-item">
      <button
        class="image-card"
        :class="{
          picked: picked === opt.word,
          correct: status === 'correct' && opt.word === question.answer,
          shake: status === 'wrong' && picked === opt.word,
        }"
        @click="choose(opt.word)"
      >
        <!-- alt 用中文释义：不显示英文，避免靠认字代替听音 -->
        <img :src="assetURL(opt.src)" :alt="opt.alt" draggable="false" />
        <span v-if="status === 'correct' && opt.word === question.answer" class="image-check">✓</span>
      </button>
      <!-- 单词位于图片卡片外；音标+喇叭默认隐藏，设置页打开后单独一行 -->
      <div class="card-label">
        <span class="card-word">{{ opt.word }}</span>
        <button
          v-if="showPhonetic"
          class="card-phonics"
          :class="{ playing: playing && playingWord === opt.word }"
          aria-label="朗读单词"
          @click="readWord(opt.word)"
        >
          <span class="card-phonetic">/{{ opt.phonetic }}/</span>
          <SpeakerIcon class="phonics-icon" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.image-item {
  /* 图片、单词、音标+喇叭纵向排列 */
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(4px, 0.8vw, 8px);
  min-width: 0;
}
.image-card {
  position: relative;
  /* 图片卡片只承载图片，文字放到卡片外，避免单词挤压图片 */
  width: 100%;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: clamp(8px, 1.5vw, 12px);
  cursor: pointer;
  box-shadow: 0 4px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease,
    border-color 0.15s ease, background 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}
.image-card:active { transform: translateY(4px); box-shadow: none; }
.image-card.picked {
  border-color: var(--blue);
  background: #e8f7ff;
  box-shadow: 0 4px 0 var(--blue-dark);
}
.image-card.correct {
  border-color: var(--primary);
  background: var(--primary-soft);
  box-shadow: 0 4px 0 var(--primary-dark);
  animation: correct-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.image-card.shake { border-color: var(--red); }
.image-card img { width: var(--img-size); height: var(--img-size); pointer-events: none; }
/* 答对勾选定位到卡片右上角，只显示对勾图标，不加圆形底色 */
.image-check {
  position: absolute;
  top: clamp(8px, 1.5vw, 12px);
  right: clamp(8px, 1.5vw, 12px);
  font-size: clamp(28px, 3.5vw, 40px);
  font-weight: 900;
  line-height: 1;
  color: var(--primary);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
  pointer-events: none;
  animation: image-check-pop 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes image-check-pop {
  from { transform: scale(0) rotate(-30deg); }
  to { transform: scale(1) rotate(0); }
}
/* 单词在图片卡片下方，音标+喇叭再单独一行 */
.card-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(4px, 0.8vw, 6px);
  width: 100%;
}
.card-word {
  max-width: 100%;
  font-size: clamp(20px, 2.6vw, 26px);
  font-weight: 900;
  color: var(--ink);
  overflow-wrap: anywhere;
  user-select: none;
}
.card-phonics {
  /* 儿童点按区 ≥ 80px */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  min-height: 44px;
  padding: 4px 10px;
  border-radius: 10px;
  border: 2px solid var(--border);
  background: #fff;
  color: var(--primary);
  cursor: pointer;
  box-shadow: 0 3px 0 var(--border);
  transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.08s ease;
}
/* 音标含 IPA 扩展字符，显式给一套覆盖较全的字体栈，避免设备回退成方框 */
.card-phonetic {
  font-family: "Segoe UI", "Noto Sans", "Helvetica Neue", Arial, sans-serif;
  font-size: clamp(12px, 1.5vw, 15px);
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
}
.phonics-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
/* 正在朗读该单词：喇叭轻轻跳动，音标标签同步高亮 */
.card-phonics.playing { border-color: var(--primary); }
.card-phonics.playing .phonics-icon {
  animation: phonics-pulse 0.7s ease-in-out infinite;
  transform-origin: center;
}
@keyframes phonics-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.25); }
}
@media (prefers-reduced-motion: reduce) {
  .card-phonics.playing .phonics-icon { animation: none; }
}
.card-phonics:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--border);
}
.card-phonics:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
</style>
