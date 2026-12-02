<script setup lang="ts">
import { onMounted } from 'vue'
import { useTTS } from '../composables/useTTS'

const props = defineProps<{ text: string; auto?: boolean }>()
const tts = useTTS()

/** 点击朗读；按钮本身即用户手势，满足 iPad Safari 触发要求 */
function play(): void {
  tts.speak(props.text)
}

// auto 模式：进题自动朗读一次（导航栈由用户点击触发，可正常发声）
if (props.auto) onMounted(play)
defineExpose({ play })
</script>

<template>
  <button class="speaker-btn candy-btn" aria-label="再听一遍" @click="play">🔊</button>
</template>

<style scoped>
.speaker-btn {
  background: var(--candy-green);
  color: #fff;
  font-size: 44px;
  width: 110px;
  height: 110px;
  border-radius: 50%;
}
</style>
