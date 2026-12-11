<script setup lang="ts">
/**
 * 慢速朗读图标：一只乌龟，与喇叭图标形成「常速 / 慢速」对照。
 *
 * 与 SpeakerIcon 一样显式写宽高兜底，避免 Safari 在 flex 容器里把内联 SVG
 * 算成 300×150 的横向椭圆；颜色继承 currentColor，尺寸由使用方控制。
 */
</script>

<template>
  <svg
    class="slow-icon"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <!-- 龟壳 -->
    <path
      d="M10.5 5.5c4.4 0 7.5 3 7.5 7.2 0 1.1-.4 2.1-1.1 2.8H4.1c-.7-.7-1.1-1.7-1.1-2.8 0-4.2 3.1-7.2 7.5-7.2z"
      fill="currentColor"
    />
    <!-- 头与眼睛 -->
    <circle cx="19.2" cy="12.2" r="2.6" fill="currentColor" />
    <circle cx="19.9" cy="11.5" r="0.7" fill="#fff" />
    <!-- 四足 -->
    <rect x="4.6" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <rect x="9.2" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <rect x="13.8" y="16" width="3" height="4.2" rx="1.5" fill="currentColor" />
    <!-- 尾巴 -->
    <path d="M3.2 15.8 1 17.2l2.4.9z" fill="currentColor" />
    <!-- 龟壳纹路用白色，黄底与棕色壳上都清晰 -->
    <path class="shell-lines" d="M10.5 7.4v6.6M7.2 9.4l1.4 4.6M13.8 9.4l-1.4 4.6" />
  </svg>
</template>

<style scoped>
.slow-icon {
  display: block;
  flex: none;
}
.shell-lines {
  fill: none;
  stroke: #fff;
  stroke-width: 1.2;
  stroke-linecap: round;
}
</style>
