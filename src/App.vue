<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { unlockAudio } from './composables/useSpeech'
import TabBar from './components/TabBar.vue'

const route = useRoute()
/** 只有主页面显示底部导航，关卡/结算/设置页全屏使用 */
const showTabBar = computed(() => route.meta.tabbar === true)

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
  <TabBar v-if="showTabBar" />
</template>
