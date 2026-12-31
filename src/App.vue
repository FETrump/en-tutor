<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { unlockAudio } from './composables/useSpeech'
import TabBar from './components/TabBar.vue'

const route = useRoute()
/** 只有主页面显示底部导航，关卡/结算/设置页全屏使用 */
const showTabBar = computed(() => route.meta.tabbar === true)

/**
 * iOS Safari 只有页面注册过 touchstart 后才会稳定触发 :active 按下态，
 * 这里挂一个空监听，保证所有按钮/卡片的按下反馈都能生效。
 */
function enablePressState(): void {}

/** 阻止双击 / 手势放大网页 */
function preventZoom(event: Event): void {
  if (event.cancelable) event.preventDefault()
}

/**
 * iOS Safari 要求音频和系统语音先由用户手势触发一次才允许后续自动播放。
 * 这里监听全局首个 pointerdown，孩子点「开始」或任意按钮时一并完成音频与语音解锁。
 */
onMounted(() => {
  document.addEventListener('pointerdown', unlockAudio, { once: true })
  document.addEventListener('touchstart', enablePressState, { passive: true })
  document.addEventListener('dblclick', preventZoom, { passive: false })
  document.addEventListener('gesturestart', preventZoom, { passive: false })
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', unlockAudio)
  document.removeEventListener('touchstart', enablePressState)
  document.removeEventListener('dblclick', preventZoom)
  document.removeEventListener('gesturestart', preventZoom)
})
</script>

<template>
  <router-view />
  <TabBar v-if="showTabBar" />
</template>
