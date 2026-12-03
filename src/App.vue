<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { unlockAudio } from './composables/useSpeech'

/**
 * iOS Safari 要求音频和系统语音先由用户手势触发一次才允许后续自动播放。
 * 这里监听全局首个 pointerdown，孩子点「开始」或任意按钮时一并完成音频与语音解锁。
 */
onMounted(() => {
  document.addEventListener('pointerdown', unlockAudio, { once: true })
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', unlockAudio)
})
</script>

<template>
  <router-view />
</template>
