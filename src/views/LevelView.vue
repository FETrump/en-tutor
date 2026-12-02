<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import content from '../content/units.json'
import type { Level, Question, Unit } from '../types/content'
import { useProgress } from '../composables/useProgress'
import { useTTS } from '../composables/useTTS'
import { useAudio } from '../composables/useAudio'
import { calcStars } from '../utils/stars'
import SceneBackground from '../components/SceneBackground.vue'
import SpeakerButton from '../components/SpeakerButton.vue'
import StarBar from '../components/StarBar.vue'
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
const transitioning = ref(false)
const question = computed(() => level.questions[index.value])

/** 当前题的朗读文本：图片题先念首字母，帮助孩子建立字母—单词联系 */
function speechText(q: Question | undefined): string {
  if (!q) return ''
  if (q.type === 'letter-pick') return q.speak
  if (q.type === 'image-pick') return q.phonics ? `${q.phonics}, ${q.speak}` : q.speak
  return 'Match the pairs'
}

const speakerText = computed(() => speechText(question.value))

const hintText = computed(() => {
  if (question.value?.type === 'letter-pick') return '听一听，选出正确的字母'
  if (question.value?.type === 'image-pick') return '听一听，选出正确的图片'
  return '先点左边，再点右边，帮字母找到好朋友'
})

onMounted(() => speakCurrent())

function speakCurrent(): void {
  const q = question.value
  if (!q) return
  tts.speak(speechText(q))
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
  audio.playCorrect()
  burst.value++
  transitioning.value = true
  window.setTimeout(() => {
    transitioning.value = false
    if (index.value + 1 >= level.questions.length) finish()
    else {
      index.value++
      speakCurrent()
    }
  }, 650)
}

function mistake(): void {
  errors.value++
  audio.playWrong()
  // 再次朗读当前题，引导重试
  window.setTimeout(speakCurrent, 300)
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
      <button class="back-btn" aria-label="返回" @click="router.push('/')">←</button>
      <StarBar :total="level.questions.length" :filled="index" />
      <span class="q-counter">{{ index + 1 }} / {{ level.questions.length }}</span>
    </div>

    <div class="question-area">
      <SpeakerButton :text="speakerText" auto />
      <p class="q-hint">{{ hintText }}</p>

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

    <Confetti :burst="burst" />
  </div>
</template>

<style scoped>
.level-page { min-height: 100%; }
.q-counter { font-size: 30px; color: #5b4a3f; min-width: 110px; text-align: right; }
.q-hint { font-size: 30px; color: #5b4a3f; background: rgba(255, 255, 255, 0.85); padding: 12px 32px; border-radius: 999px; }
</style>
