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
import { shuffle } from '../utils/shuffle'
import SceneBackground from '../components/SceneBackground.vue'
import SpeakerButton from '../components/SpeakerButton.vue'
import Confetti from '../components/Confetti.vue'
import LetterPick from '../components/LetterPick.vue'
import ImagePick from '../components/ImagePick.vue'
import MatchPairs from '../components/MatchPairs.vue'
import PhonicsBlend from '../components/PhonicsBlend.vue'
import SentenceBuild from '../components/SentenceBuild.vue'
import DigraphPick from '../components/DigraphPick.vue'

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
// 数据标注 shuffle 的关卡（如数字闯关）每次进关随机出题顺序，其余保持原顺序
const questions = level.shuffle ? shuffle(level.questions) : level.questions
const index = ref(0)
const errors = ref(0)
const burst = ref(0)
const reward = ref(false)
const transitioning = ref(false)
const question = computed(() => questions[index.value])

/** 进度条按当前题号推进，给孩子“走到哪了”的直觉 */
const progressPct = computed(() =>
  questions.length ? ((index.value + 1) / questions.length) * 100 : 0,
)

/**
 * 引导语只在屏幕上显示，不朗读（已删除引导语音频）。
 * 文案仍统一取自 prompts.json，避免组件里另写一份。
 */
type PromptTable = Record<Question['type'], string>
const HINTS = prompts.zh as PromptTable

/**
 * 题目内容：字母题读字母，图片题只读单词，配对题没有可读内容。
 * 图片题不预生成单词音频（后续单词会持续增加），统一交给系统语音；
 * 自动切题与手动点音标都读同一个单词，才能保证听到的是同一个音色。
 */
function contentParts(q: Question): SpeechPart[] {
  if (q.type === 'match-pairs') return []
  // 拼读题先逐块读音、再读完整单词，给孩子「拼—合」的示范
  if (q.type === 'phonics-blend') {
    return [...q.sounds.map((sound) => ({ text: sound.say })), { text: q.speak }]
  }
  if (q.type === 'digraph-pick') return [{ text: q.word }]
  return [{ text: q.speak }]
}

const speakerParts = computed(() => (question.value ? contentParts(question.value) : []))

const hintText = computed(() => (question.value ? HINTS[question.value.type] : ''))

/** 进关与切题都只读题目内容；引导语只在屏幕上显示 */
function speakCurrent(): void {
  const q = question.value
  if (!q) return
  const parts = contentParts(q)
  // 配对题没有可读内容，不发空朗读
  if (parts.length) speech.speakSequence(parts)
}

// 进入关卡自动朗读当前题内容（字母/单词）；后续切题由 advance() 调 speakCurrent()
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

/** 句子题点错词块：组件已朗读该词，这里只计错并给音效反馈 */
function handleSentenceWrong(): void {
  errors.value++
  audio.playWrong()
}

function handleSentenceComplete(): void {
  if (transitioning.value) return
  advance()
}

function advance(): void {
  const isLast = index.value + 1 >= questions.length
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
  // 答错也只重读当前题内容，引导重试
  window.setTimeout(speakCurrent, 300)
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
      <div class="progress-track" role="progressbar" :aria-valuenow="index + 1" aria-valuemin="1" :aria-valuemax="questions.length">
        <div class="progress-fill" :style="{ width: progressPct + '%' }"></div>
      </div>
      <span class="q-counter">{{ index + 1 }} / {{ questions.length }}</span>
    </div>

    <div class="question-area">
      <div class="prompt-card">
        <SpeakerButton v-if="speakerParts.length" :parts="speakerParts" />
        <SpeakerButton v-if="speakerParts.length" slow :parts="speakerParts" />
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
      <PhonicsBlend
        v-else-if="question.type === 'phonics-blend'"
        :question="question"
        :disabled="transitioning"
        @select="handlePick"
      />
      <SentenceBuild
        v-else-if="question.type === 'sentence-build'"
        :question="question"
        :disabled="transitioning"
        @wrong="handleSentenceWrong"
        @complete="handleSentenceComplete"
      />
      <DigraphPick
        v-else-if="question.type === 'digraph-pick'"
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
  /* 卡片内喇叭略缩小，压低提示卡高度；点按区仍保持 ≥80px */
  --speaker: 80px;
  /* 手机窄屏时让说明文字换行，而不是把卡片撑出屏幕 */
  max-width: 100%;
  /* 窄屏放不下「大喇叭 + 慢速 + 提示文字」时整体换行，不挤压 80px 按钮 */
  flex-wrap: wrap;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: clamp(5px, 0.7vw, 9px) clamp(18px, 2.5vw, 30px) clamp(5px, 0.7vw, 9px) clamp(8px, 1vw, 14px);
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
