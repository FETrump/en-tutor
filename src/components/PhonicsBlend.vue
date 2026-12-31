<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AnswerStatus, ImagePickQuestion, PhonicsBlendQuestion } from '../types/content'
import type { SpeechPart } from '../composables/useTTS'
import { useSpeech } from '../composables/useSpeech'
import ImagePick from './ImagePick.vue'
import SpeakerIcon from './SpeakerIcon.vue'
import SpeakerButton from './SpeakerButton.vue'

const props = withDefaults(
  defineProps<{
    question: PhonicsBlendQuestion
    disabled: boolean
    picked?: string | null
    status?: AnswerStatus
    hint?: string
    speakerParts?: SpeechPart[]
  }>(),
  { picked: null, status: 'idle', hint: '', speakerParts: () => [] },
)
const emit = defineEmits<{ select: [word: string] }>()
const speech = useSpeech()

/** 图片选择复用 ImagePick，拼读题只在上面加音块与「合起来读」 */
const picker = computed<ImagePickQuestion>(() => ({
  type: 'image-pick',
  speak: props.question.speak,
  options: props.question.options,
  answer: props.question.answer,
}))

const activeSound = ref(-1)
const blending = ref(false)
/** 只让自己发起的朗读驱动动画，避免上方大喇叭播放时音块乱跳 */
const owner = {}
const playing = computed(() => Boolean(speech.speaking?.value) && speech.source?.value === owner)

watch(() => props.question, () => {
  activeSound.value = -1
  blending.value = false
})
watch(playing, (on) => {
  if (!on) {
    activeSound.value = -1
    blending.value = false
  }
})

/** 单独朗读一个音块，帮孩子把单词拆开听 */
function readSound(index: number): void {
  if (props.disabled) return
  if (speech.speakSequence([{ text: props.question.sounds[index].say }], owner)) {
    activeSound.value = index
  }
}

/** 把三个音块合成完整单词 */
function blend(): void {
  if (props.disabled) return
  if (speech.speakSequence([{ text: props.question.speak }], owner)) blending.value = true
}
</script>

<template>
  <div class="phonics-board">
    <!-- 顶部喇叭、音块、合起来读合并为一条紧凑工具栏，给下方图片留出一屏空间 -->
    <div class="blend-toolbar">
      <div class="blend-tools">
        <SpeakerButton v-if="speakerParts.length" slow :parts="speakerParts" />
        <SpeakerButton v-if="speakerParts.length" :parts="speakerParts" />
        <div class="sound-row" aria-label="音块">
          <button
            v-for="(sound, i) in question.sounds"
            :key="sound.ipa"
            class="sound-chip"
            :class="{ playing: playing && activeSound === i }"
            :disabled="disabled"
            @click="readSound(i)"
          >
            <span class="sound-ipa">/{{ sound.ipa }}/</span>
          </button>
        </div>
        <button class="blend-btn" :class="{ playing: playing && blending }" :disabled="disabled" @click="blend">
          <!-- 与图片音标旁的喇叭共用同一个图标组件；固定尺寸避免手机窄屏被 flex 压缩变形 -->
          <SpeakerIcon class="blend-icon" />
          <span>合起来读</span>
          <span class="blend-word">{{ question.speak }}</span>
        </button>
      </div>
      <p v-if="hint" class="q-hint">{{ hint }}</p>
    </div>
    <ImagePick
      :question="picker"
      :disabled="disabled"
      :picked="picked"
      :status="status"
      @select="emit('select', $event)"
    />
  </div>
</template>

<style scoped>
.phonics-board {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(16px, 2.4vh, 24px);
  width: 100%;
}
/* 喇叭 + 音块 + 合起来读：同一张卡片、同一行，中文提示缩成底部小字 */
.blend-toolbar {
  --speaker: 64px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(6px, 1vh, 10px);
  width: 100%;
  max-width: calc(var(--opt-w) * 2 + var(--gap));
  padding: clamp(8px, 1.2vw, 12px) clamp(12px, 2vw, 20px);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  box-shadow: var(--card-shadow);
}
.blend-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: clamp(10px, 1.6vw, 16px);
  width: 100%;
}
.q-hint {
  font-size: clamp(15px, 1.8vw, 19px);
  font-weight: 700;
  line-height: 1.3;
  color: var(--ink-soft);
  text-align: center;
}
.sound-row {
  display: flex;
  justify-content: center;
  gap: clamp(10px, 1.6vw, 16px);
}
.sound-chip {
  /* 儿童点按区 ≥ 80px */
  min-width: clamp(72px, 9vw, 100px);
  min-height: 80px;
  padding: 6px 14px;
  border: 2px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: 0 4px 0 var(--border);
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease, border-color 0.15s ease;
}
.sound-chip:active { transform: translateY(4px); box-shadow: none; }
.sound-ipa {
  font-family: "Segoe UI", "Noto Sans", Arial, sans-serif;
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 900;
  color: var(--blue-dark);
}
.blend-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 80px;
  padding: 8px 26px;
  border: 3px solid var(--primary-dark);
  border-radius: 999px;
  background: var(--primary);
  color: #fff;
  font-family: inherit;
  font-size: clamp(20px, 2.6vw, 26px);
  font-weight: 900;
  box-shadow: 0 5px 0 var(--primary-dark);
  cursor: pointer;
}
.blend-btn:active { transform: translateY(5px); box-shadow: none; }
.blend-word { font-size: clamp(22px, 2.8vw, 30px); }
.blend-icon {
  /* 固定正方形：不用 vw/clamp，窄屏、长单词或旧内核下都不会被压成椭圆 */
  flex: none;
  width: 26px;
  height: 26px;
  aspect-ratio: 1 / 1;
}
.sound-chip.playing,
.blend-btn.playing { border-color: var(--blue); animation: blend-pulse 0.7s ease-in-out infinite; }
/* 正在朗读时轻微呼吸，提示孩子声音从哪个音块出来 */
@keyframes blend-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}
@media (prefers-reduced-motion: reduce) {
  .sound-chip.playing, .blend-btn.playing { animation: none; }
}
</style>
