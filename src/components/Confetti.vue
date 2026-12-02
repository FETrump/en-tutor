<script setup lang="ts">
import { ref, watch } from 'vue'

/** burst 递增触发一次彩带爆发 */
const props = defineProps<{ burst: number }>()

interface Piece {
  id: number
  left: number
  color: string
  delay: number
  size: number
  round: boolean
}

const pieces = ref<Piece[]>([])
let seq = 0

const COLORS = ['#58cc02', '#1cb0f6', '#ce82ff', '#ffc800', '#ff4b4b', '#ff9600']

watch(() => props.burst, (n) => {
  if (n <= 0) return
  // 24 片、尺寸随机、方形与圆形混排，比单一色块更有庆祝感
  pieces.value = Array.from({ length: 24 }, () => ({
    id: seq++,
    left: 8 + Math.random() * 84,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    delay: Math.random() * 0.18,
    size: 9 + Math.random() * 9,
    round: Math.random() > 0.6,
  }))
  window.setTimeout(() => { pieces.value = [] }, 1400)
})
</script>

<template>
  <div class="confetti-layer">
    <span
      v-for="p in pieces"
      :key="p.id"
      class="piece"
      :class="{ round: p.round }"
      :style="{
        left: p.left + '%',
        background: p.color,
        width: p.size + 'px',
        height: (p.round ? p.size : p.size * 1.4) + 'px',
        animationDelay: p.delay + 's',
      }"
    ></span>
  </div>
</template>

<style scoped>
.confetti-layer { position: fixed; inset: 0; pointer-events: none; z-index: 50; overflow: hidden; }
.piece {
  position: absolute;
  top: -24px;
  border-radius: 3px;
  animation: fall 1.15s cubic-bezier(0.25, 0.6, 0.35, 1) forwards;
}
.piece.round { border-radius: 50%; }
@keyframes fall {
  to { transform: translateY(108vh) rotate(680deg); opacity: 0.85; }
}
</style>
