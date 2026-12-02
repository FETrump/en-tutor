<script setup lang="ts">
/** 星星进度条：filled/total 颗点亮，剩余灰色 */
const props = defineProps<{ total: number; filled: number }>()
</script>

<template>
  <div class="starbar">
    <span v-for="i in props.total" :key="i" class="star" :class="{ lit: i <= props.filled }">⭐</span>
  </div>
</template>

<style scoped>
.starbar {
  display: flex;
  gap: 10px;
  justify-content: center;
}
.star {
  font-size: 38px;
  filter: grayscale(1) opacity(0.45);
  transition: transform 0.25s, filter 0.25s;
}
.star.lit {
  filter: none;
  animation: star-pop 0.35s ease;
}
@keyframes star-pop {
  0% { transform: scale(0.4); }
  60% { transform: scale(1.4); }
  100% { transform: scale(1); }
}
</style>
