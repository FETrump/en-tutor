<script setup lang="ts">
import { ref, watch } from 'vue'

/** burst 递增触发一次彩带爆发 */
const props = defineProps<{ burst: number }>()
const pieces = ref<{ id: number; left: number; color: string; delay: number }[]>([])
let seq = 0

const COLORS = ['#FFC93C', '#58CC72', '#4AC0FF', '#FF9630', '#FF85A2', '#CE82FF']

watch(() => props.burst, (n) => {
  if (n <= 0) return
  pieces.value = Array.from({ length: 16 }, () => ({
    id: seq++,
    left: 20 + Math.random() * 60,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    delay: Math.random() * 0.15,
  }))
  window.setTimeout(() => { pieces.value = [] }, 1200)
})
</script>

<template>
  <div class="confetti-layer">
    <span
      v-for="p in pieces"
      :key="p.id"
      class="piece"
      :style="{ left: p.left + '%', background: p.color, animationDelay: p.delay + 's' }"
    ></span>
  </div>
</template>

<style scoped>
.confetti-layer { position: fixed; inset: 0; pointer-events: none; z-index: 50; overflow: hidden; }
.piece {
  position: absolute;
  top: -20px;
  width: 16px;
  height: 22px;
  border-radius: 4px;
  animation: fall 1.1s ease-in forwards;
}
@keyframes fall {
  to { transform: translateY(105vh) rotate(720deg); opacity: 0.9; }
}
</style>
