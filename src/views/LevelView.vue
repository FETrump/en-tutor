<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import content from '../content/units.json'
import prompts from '../content/prompts.json'
import type { Level, Question, Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useSpeech } from '../composables/useSpeech'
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
const speech = useSpeech()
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
const lastLevelId = ref<string | null>(null) // 记录上一次朗读所在关卡，同关内切换卡片不重复念引导语
const question = computed(() => level.questions[index.value])

/** 进度条按当前题号推进，给孩子“走到哪了”的直觉 */
const progressPct = computed(() =>
  level.questions.length ? ((index.value + 1) / level.questions.length) * 100 : 0,
)

/**
 * 屏幕提示与朗读共用 prompts.json，保证「听到的」「看到的」以及生成脚本的文案完全一致。
 * 修改这里的文案后必须重跑 `npm run voice`，否则 voice-map 覆盖测试会失败。
 */
type PromptTable = Record<Question['type'], string>
const EN_INSTRUCTIONS = prompts.en as PromptTable
const HINTS = prompts.zh as PromptTable

/**
 * 题目内容：字母题读字母，图片题只读单词。
 * 图片题不预生成单词音频（后续单词会持续增加），统一交给系统语音；
 * 自动切题与手动点音标都读同一个单词，才能保证听到的是同一个音色。
 */
function contentParts(q: Question): SpeechPart[] {
  if (q.type === 'match-pairs') return []
  return [{ text: q.speak }]
}

/** 完整朗读：英文指令 → 中文解释 → 题目内容 */
function speechParts(q: Question | undefined): SpeechPart[] {
  if (!q) return []
  return [
    { text: EN_INSTRUCTIONS[q.type] },
    { text: HINTS[q.type], lang: 'zh' },
    ...contentParts(q),
  ]
}

/**
 * 喇叭按钮只重读要学的单词/字母，不重复引导语，也不念图片题的拼读字母。
 * 配对题没有可读的字母/单词，回退到引导语，避免按钮点了没反应。
 */
function replayParts(q: Question): SpeechPart[] {
  if (q.type === 'match-pairs') return speechParts(q)
  return [{ text: q.speak }]
}

const speakerParts = computed(() => (question.value ? replayParts(question.value) : []))

const hintText = computed(() => (question.value ? HINTS[question.value.type] : ''))

/** 引导语只在进入关卡时读一次，同关内切换卡片只读题目内容 */
function speakCurrent(): void {
  const q = question.value
  if (!q) return
  const isNewLevel = lastLevelId.value !== level.id
  lastLevelId.value = level.id
  speech.speakSequence(isNewLevel ? speechParts(q) : contentParts(q))
}

/** 答错后的重听只读题目内容，反复念“听一听…”会变成噪音 */
function speakContent(): void {
  const q = question.value
  if (q) speech.speakSequence(contentParts(q))
}

// 进入关卡自动朗读一次完整引导语；后续切题由 advance() 调 speakCurrent()
onMounted(speakCurrent)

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

// 离开关卡时立刻停掉音频，避免结算页还在念题
onUnmounted(() => speech.cancel())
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
        <SpeakerButton :parts="speakerParts" />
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
