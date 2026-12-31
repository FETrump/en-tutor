<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import content from '../content/units.json'
import prompts from '../content/prompts.json'
import type { AnswerStatus, Level, Question, Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { SLOW_RATE, useSpeech } from '../composables/useSpeech'
import type { SpeechPart } from '../composables/useTTS'
import { useAudio } from '../composables/useAudio'
import { calcStars } from '../utils/stars'
import { shuffle } from '../utils/shuffle'
import { pickReward } from '../utils/celebration'
import type { RewardDef, RewardKind } from '../utils/celebration'
import SceneBackground from '../components/SceneBackground.vue'
import SpeakerButton from '../components/SpeakerButton.vue'
import RewardBurst from '../components/RewardBurst.vue'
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
// 当前选中的答案（选项题）；配对题用 ready 表示「已完成待检查」，句子题用 built 保存已排好的词
const picked = ref<string | null>(null)
const ready = ref(false)
const built = ref<string[]>([])
// answering：等待选择/检查；correct：检查通过等待继续；wrong：答错短暂反馈
const phase = ref<'answering' | 'correct' | 'wrong'>('answering')
/** 当前连续答对次数：每满 3 次触发一次载具大动画，答错清零 */
const streak = ref(0)
/** 上一次大动画的载具，随机时避开它避免连续重复 */
const lastBigReward = ref<RewardKind | null>(null)
/** 本题正在播放的奖励动画；null 表示未播放 */
const activeReward = ref<RewardDef | null>(null)
/** 「继续」是否已解锁：等成功动画播完才允许点，防止孩子连点跳题 */
const continueReady = ref(false)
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

/**
 * 检查通过后底部显示的中文解释：
 * 单词题取正确选项的中文释义，句子题取数据里的中文翻译。
 * 字母、配对题没有可解释的含义，返回空串（不显示这一行）。
 */
const explanation = computed(() => {
  const q = question.value
  if (!q) return ''
  if (q.type === 'image-pick' || q.type === 'phonics-blend') {
    return q.options.find((option) => option.word === q.answer)?.alt ?? ''
  }
  if (q.type === 'digraph-pick') return q.image.alt
  if (q.type === 'sentence-build') return q.zh ?? q.image.alt
  return ''
})

/** 传给选项组件的作答状态：检查后高亮正确/错误 */
const answerStatus = computed<AnswerStatus>(() => {
  if (phase.value === 'correct') return 'correct'
  if (phase.value === 'wrong') return 'wrong'
  return 'idle'
})

/** 进关与切题都只读题目内容；引导语只在屏幕上显示；默认慢速朗读 */
function speakCurrent(): void {
  const q = question.value
  if (!q) return
  const parts = contentParts(q)
  // 配对题没有可读内容，不发空朗读
  if (parts.length) speech.speakSequence(parts, undefined, { rate: SLOW_RATE })
}

// 进入关卡自动朗读当前题内容（字母/单词）；后续切题由 handleContinue() 调 speakCurrent()
onMounted(speakCurrent)

/**
 * 检查按钮是否可点：
 * 选项题选好即可检查；配对题全部配对完成、句子题全部排好词才可检查。
 */
const canCheck = computed(() => {
  if (phase.value !== 'answering' || !question.value) return false
  const q = question.value
  if (q.type === 'match-pairs') return ready.value
  if (q.type === 'sentence-build') return built.value.length === q.words.length
  return picked.value !== null
})

/** 选项题点击：只记录选择，不立即判对错 */
function handlePick(option: string): void {
  if (phase.value !== 'answering') return
  picked.value = option
}

function handlePairWrong(): void {
  errors.value++
  audio.playWrong()
}

/** 配对题完成：只是达到可检查状态，不自动推进 */
function handleReady(): void {
  if (phase.value !== 'answering') return
  ready.value = true
}

/** 句子题词序变化：只记录当前排列，对错交给「检查」按钮 */
function handleSentenceChange(words: string[]): void {
  built.value = words
}

function isAnswerCorrect(): boolean {
  const q = question.value
  if (!q) return false
  if (q.type === 'match-pairs') return ready.value
  if (q.type === 'sentence-build') {
    return built.value.length === q.words.length && built.value.every((w, i) => w === q.words[i])
  }
  return picked.value === q.answer
}

/**
 * 检查：答对播放「钉」声并进入正确态，等待孩子点「继续」；
 * 答错只计错并轻晃所选答案，不推进，可重新选择。
 */
function handleCheck(): void {
  if (!canCheck.value) return
  if (isAnswerCorrect()) {
    audio.playDing()
    phase.value = 'correct'
    streak.value++
    const reward = pickReward(streak.value, lastBigReward.value)
    if (reward) {
      lastBigReward.value = reward.kind
      activeReward.value = reward
      continueReady.value = false
      return
    }
    activeReward.value = null
    continueReady.value = true
    return
  }
  // 答错清零连对，并保持不扣分的温和反馈
  streak.value = 0
  errors.value++
  audio.playWrong()
  phase.value = 'wrong'
  window.setTimeout(() => {
    if (phase.value === 'wrong') {
      phase.value = 'answering'
      picked.value = null
    }
  }, 450)
  // 答错也只重读当前题内容，引导重试
  window.setTimeout(speakCurrent, 300)
}

/** 成功动画播完：移除覆盖层并解锁「继续」 */
function onRewardDone(): void {
  activeReward.value = null
  continueReady.value = true
}

/** 继续：最后一题进结算，否则切下一题并朗读题目内容；动画未完不允许继续 */
function handleContinue(): void {
  if (phase.value !== 'correct' || !continueReady.value) return
  if (index.value + 1 >= questions.length) {
    finish()
    return
  }
  index.value++
  picked.value = null
  ready.value = false
  built.value = []
  phase.value = 'answering'
  activeReward.value = null
  continueReady.value = false
  speakCurrent()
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
      <!-- 拼读题把喇叭、音块、合起来读整合进同一工具栏，由组件内部渲染提示 -->
      <div v-if="question.type !== 'phonics-blend'" class="prompt-card">
        <SpeakerButton v-if="speakerParts.length" slow :parts="speakerParts" />
        <SpeakerButton v-if="speakerParts.length" :parts="speakerParts" />
        <p class="q-hint">{{ hintText }}</p>
      </div>

      <LetterPick
        v-if="question.type === 'letter-pick'"
        :question="question"
        :disabled="phase !== 'answering'"
        :picked="picked"
        :status="answerStatus"
        @select="handlePick"
      />
      <ImagePick
        v-else-if="question.type === 'image-pick'"
        :question="question"
        :disabled="phase !== 'answering'"
        :picked="picked"
        :status="answerStatus"
        @select="handlePick"
      />
      <PhonicsBlend
        v-else-if="question.type === 'phonics-blend'"
        :question="question"
        :disabled="phase !== 'answering'"
        :picked="picked"
        :status="answerStatus"
        :hint="hintText"
        :speaker-parts="speakerParts"
        @select="handlePick"
      />
      <SentenceBuild
        v-else-if="question.type === 'sentence-build'"
        :question="question"
        :disabled="phase !== 'answering'"
        :status="answerStatus"
        @change="handleSentenceChange"
      />
      <DigraphPick
        v-else-if="question.type === 'digraph-pick'"
        :question="question"
        :disabled="phase !== 'answering'"
        :picked="picked"
        :status="answerStatus"
        @select="handlePick"
      />
      <MatchPairs
        v-else
        :question="question"
        :disabled="phase !== 'answering'"
        @wrong="handlePairWrong"
        @complete="handleReady"
      />
    </div>

    <div class="answer-bar" :class="{ correct: phase === 'correct' }">
      <div class="answer-panel">
        <transition name="feedback">
          <div v-if="phase === 'correct'" class="answer-feedback">
            <p class="answer-correct" role="status">
              <span class="answer-correct-icon">✓</span>正确
            </p>
            <p v-if="explanation" class="answer-explain">{{ explanation }}</p>
          </div>
        </transition>
        <button
          class="check-btn"
          :class="{ ready: phase === 'correct' ? continueReady : canCheck }"
          :disabled="phase === 'correct' ? !continueReady : !canCheck"
          @click="phase === 'correct' ? handleContinue() : handleCheck()"
        >
          {{ phase === 'correct' ? '继续' : '检查' }}
        </button>
      </div>
    </div>
    <RewardBurst v-if="activeReward" :reward="activeReward" @done="onRewardDone" />
  </div>
</template>

<style scoped>
.level-page {
  min-height: 100%;
  /* 给底部固定的检查栏留出空间，避免遮住最后一行选项 */
  padding-bottom: clamp(96px, 12vh, 116px);
}
.back-btn {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 14px;
  font-size: 26px;
}
/* 视觉缩小但用伪元素把可点区域补到 80×80 */
.back-btn::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.question-area { animation: q-in 0.3s ease; }
.prompt-card {
  display: flex;
  align-items: center;
  gap: clamp(14px, 2vw, 22px);
  /* 卡片内喇叭缩小，压低提示卡高度；伪元素补足 80px 点按区 */
  --speaker: 64px;
  /* 与下方选项 / 图片网格保持同宽 */
  width: 100%;
  max-width: calc(var(--opt-w) * 2 + var(--gap));
  /* 窄屏放不下「大喇叭 + 慢速 + 提示文字」时整体换行，不挤压 80px 按钮 */
  flex-wrap: wrap;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: clamp(5px, 0.7vw, 9px) clamp(18px, 2.5vw, 30px) clamp(5px, 0.7vw, 9px) clamp(8px, 1vw, 14px);
  box-shadow: var(--card-shadow);
}
.q-hint { font-size: var(--hint); font-weight: 700; color: var(--ink); }

/* 底部固定反馈块：对勾 + 正确 / 中文解释 / 100% 宽按钮 */
.answer-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  padding: clamp(18px, 2.4vh, 24px) max(var(--page-pad), env(safe-area-inset-right))
    max(18px, env(safe-area-inset-bottom)) max(var(--page-pad), env(safe-area-inset-left));
  background: var(--surface);
  border-top: 2px solid var(--border);
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -6px 20px rgba(0, 0, 0, 0.08);
  transition: background 0.2s ease, border-color 0.2s ease;
}
.answer-bar.correct {
  background: var(--primary-soft);
  border-top-color: var(--primary);
}
.answer-panel {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.4vh, 14px);
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
}
.answer-feedback {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.answer-correct {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: clamp(20px, 2.4vw, 26px);
  font-weight: 900;
  color: var(--primary-dark);
}
.answer-correct-icon {
  display: grid;
  place-items: center;
  width: clamp(32px, 4vw, 44px);
  height: clamp(32px, 4vw, 44px);
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  font-size: clamp(20px, 2.4vw, 26px);
  line-height: 1;
}
.answer-explain {
  padding-left: calc(clamp(32px, 4vw, 44px) + 10px);
  font-size: clamp(18px, 2.2vw, 24px);
  font-weight: 700;
  color: var(--primary-dark);
}
.check-btn {
  width: 100%;
  min-height: calc(var(--tap) * 2 / 3);
  margin: clamp(9px, 1.4vh, 13px) 0;
  padding: 0 clamp(20px, 3vw, 40px);
  border: none;
  border-radius: 16px;
  font-family: inherit;
  font-size: clamp(22px, 2.8vw, 30px);
  font-weight: 900;
  color: #fff;
  background: #cfcfcf;
  box-shadow: 0 4px 0 #b3b3b3;
  cursor: pointer;
  transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.08s ease;
}
.check-btn.ready {
  background: var(--primary);
  box-shadow: 0 4px 0 var(--primary-dark);
}
.check-btn:not(:disabled):active {
  transform: translateY(4px);
  box-shadow: none;
}
.check-btn:disabled { cursor: default; }
.feedback-enter-active { animation: feedback-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
@keyframes feedback-in {
  from { opacity: 0; transform: translateY(8px) scale(0.9); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes q-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
