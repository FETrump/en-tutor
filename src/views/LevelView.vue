<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Level, Question, Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useTTS } from '../composables/useTTS'
import type { SpeechPart } from '../composables/useTTS'
import { useAudio } from '../composables/useAudio'
import { calcStars } from '../utils/stars'
import SceneBackground from '../components/SceneBackground.vue'
import SpeakerButton from '../components/SpeakerButton.vue'
import Confetti from '../components/Confetti.vue'
import LetterPick from '../components/LetterPick.vue'
import ImagePick from '../components/ImagePick.vue'
import MatchPairs from '../components/MatchPairs.vue'

const route = useRoute()
const router = useRouter()
const progress = useProgress()
const tts = useTTS()
const audio = useAudio()

const units = content.units as Unit[]
// 关卡查表：坏链接回退主页，避免白屏
const found = units.flatMap((u) => u.levels).find((l) => l.id === route.params.id)
if (!found) router.replace('/')

const level = (found ?? { id: '', title: '', questions: [] }) as Level
const index = ref(0)
const errors = ref(0)
const burst = ref(0)
const reward = ref(false)
const transitioning = ref(false)
const question = computed(() => level.questions[index.value])

/** 进度条按当前题号推进，给孩子“走到哪了”的直觉 */
const progressPct = computed(() =>
  level.questions.length ? ((index.value + 1) / level.questions.length) * 100 : 0,
)

/**
 * 三种题型的英文指令与中文解释。
 * 5 岁零基础孩子听不懂英文指令，所以每句英文后面都要跟中文，先听音再理解玩法。
 */
const INSTRUCTIONS: Record<Question['type'], { en: string; zh: string }> = {
  'letter-pick': { en: 'Listen and choose the letter', zh: '听一听，选出正确的字母' },
  'image-pick': { en: 'Listen and choose the picture', zh: '听一听，选出正确的图片' },
  'match-pairs': { en: 'Match the pairs', zh: '把大写和小写字母配对' },
}

/** 题目内容：字母题读字母，图片题先念首字母再念单词 */
function contentParts(q: Question): SpeechPart[] {
  if (q.type === 'letter-pick') return [{ text: q.speak }]
  if (q.type === 'image-pick') return [{ text: q.phonics ? `${q.phonics}, ${q.speak}` : q.speak }]
  return []
}

/** 完整朗读：英文指令 → 中文解释 → 题目内容 */
function speechParts(q: Question | undefined): SpeechPart[] {
  if (!q) return []
  const hint = INSTRUCTIONS[q.type]
  return [{ text: hint.en }, { text: hint.zh, lang: 'zh' }, ...contentParts(q)]
}

const speakerParts = computed(() => speechParts(question.value))

const hintText = computed(() => {
  if (question.value?.type === 'letter-pick') return '听一听，选出正确的字母'
  if (question.value?.type === 'image-pick') return '听一听，选出正确的图片'
  return '先点左边，再点右边，帮字母找到好朋友'
})

// 首题朗读交给 SpeakerButton 的 auto，避免同一题重复触发两次朗读
function speakCurrent(): void {
  const q = question.value
  if (!q) return
  tts.speakSequence(speechParts(q))
}

/** 答错后的重听只读题目内容，反复念“听一听…”会变成噪音 */
function speakContent(): void {
  const q = question.value
  if (q) tts.speakSequence(contentParts(q))
}

/** 选项题（选字母/选图）通用：答对推进，答错只计数并重播（不惩罚） */
function handlePick(option: string): void {
  if (transitioning.value) return
  const q = question.value as { answer?: string }
  if (option === q.answer) advance()
  else mistake()
}

function handlePairWrong(): void {
  errors.value++
  audio.playWrong()
}

function handlePairComplete(): void {
  if (transitioning.value) return
  advance()
}

function advance(): void {
  const isLast = index.value + 1 >= level.questions.length
  // 最后一题用更完整的通关和弦，普通题用短琶音
  if (isLast) audio.playComplete()
  else audio.playCorrect()
  burst.value++
  reward.value = true
  transitioning.value = true
  window.setTimeout(() => {
    reward.value = false
    transitioning.value = false
    if (isLast) finish()
    else {
      index.value++
      speakCurrent()
    }
  }, 650)
}

function mistake(): void {
  errors.value++
  audio.playWrong()
  // 再次朗读当前题内容，引导重试
  window.setTimeout(speakContent, 300)
}

function finish(): void {
  progress.recordResult(level.id, calcStars(errors.value))
  router.replace(`/result/${level.id}`)
}
</script>

<template>
  <div v-if="question" class="level-page">
    <SceneBackground />
    <div class="page-topbar">
      <button class="back-btn" aria-label="返回" @click="router.push('/')">✕</button>
      <div class="progress-track" role="progressbar" :aria-valuenow="index + 1" aria-valuemin="1" :aria-valuemax="level.questions.length">
        <div class="progress-fill" :style="{ width: progressPct + '%' }"></div>
      </div>
      <span class="q-counter">{{ index + 1 }} / {{ level.questions.length }}</span>
    </div>

    <div class="question-area">
      <div class="prompt-card">
        <SpeakerButton :parts="speakerParts" auto />
        <p class="q-hint">{{ hintText }}</p>
      </div>

      <LetterPick
        v-if="question.type === 'letter-pick'"
        :question="question"
        :disabled="transitioning"
        @select="handlePick"
      />
      <ImagePick
        v-else-if="question.type === 'image-pick'"
        :question="question"
        :disabled="transitioning"
        @select="handlePick"
      />
      <MatchPairs
        v-else
        :question="question"
        :disabled="transitioning"
        @wrong="handlePairWrong"
        @complete="handlePairComplete"
      />
    </div>

    <transition name="reward">
      <div v-if="reward" class="reward">+1 <span class="reward-star">★</span></div>
    </transition>
    <Confetti :burst="burst" />
  </div>
</template>

<style scoped>
.level-page { min-height: 100%; }
.question-area { animation: q-in 0.3s ease; }
.prompt-card {
  display: flex;
  align-items: center;
  gap: clamp(14px, 2vw, 22px);
  /* 手机窄屏时让说明文字换行，而不是把卡片撑出屏幕 */
  max-width: 100%;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: clamp(8px, 1vw, 14px) clamp(18px, 2.5vw, 30px) clamp(8px, 1vw, 14px) clamp(8px, 1vw, 14px);
  box-shadow: var(--card-shadow);
}
.q-hint { font-size: var(--hint); font-weight: 700; color: var(--ink); }
.reward {
  position: fixed;
  top: 22%;
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  pointer-events: none;
  font-size: clamp(28px, 3vw, 38px);
  font-weight: 900;
  color: var(--primary);
  background: var(--surface);
  border: 2px solid var(--primary);
  border-radius: 999px;
  padding: 6px 22px;
  box-shadow: 0 4px 0 var(--primary-dark);
}
.reward-star { color: var(--yellow); }
.reward-enter-active { animation: reward-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
.reward-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.reward-leave-to { opacity: 0; transform: translateX(-50%) translateY(-16px); }
@keyframes reward-in {
  from { opacity: 0; transform: translateX(-50%) translateY(18px) scale(0.8); }
  to { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
}
@keyframes q-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
