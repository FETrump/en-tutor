<script setup lang="ts">
/**
 * 统一的喇叭图标。
 *
 * 图片音标旁、拼读「合起来」按钮、顶部大喇叭、音标乐园共用同一份路径，
 * 避免各处各写一遍导致图形或粗细不一致。尺寸与颜色由使用方通过 class 控制，
 * 颜色继承 `currentColor`。
 */
</script>

<template>
  <svg class="speaker-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l4.6 3.6a1 1 0 0 0 1.6-.8V5.2a1 1 0 0 0-1.6-.8L8 8H5.5A1.5 1.5 0 0 0 4 9.5z" fill="currentColor" />
    <path d="M16.2 8.4a5 5 0 0 1 0 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    <path d="M18.8 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
</template>

<style scoped>
/* SVG 默认按基线对齐，改成块级可避免在 flex/inline 容器里产生多余空隙 */
.speaker-icon {
  display: block;
  flex: none;
}
</style>
