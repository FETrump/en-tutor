<script setup lang="ts">
import { ref } from 'vue'

/** 关卡地图节点：绿色 3D 圆钮，完成显示对勾与星数，锁定显示锁 */
const props = defineProps<{ levelId: string; title: string; stars: number; unlocked: boolean }>()
const emit = defineEmits<{ open: [levelId: string] }>()
const shaking = ref(false)

function tap(): void {
  if (props.unlocked) {
    emit('open', props.levelId)
    return
  }
  // 锁定节点轻晃提示，不出现文字说教
  shaking.value = true
  window.setTimeout(() => { shaking.value = false }, 450)
}
</script>

<template>
  <div class="node-wrap">
    <button
      class="node"
      :class="{ done: stars > 0, locked: !unlocked, next: unlocked && stars === 0, shake: shaking }"
      :aria-label="unlocked ? title : `${title}（未解锁）`"
      @click="tap"
    >
      <svg v-if="!unlocked" class="ico lock" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        <rect x="5" y="10" width="14" height="10" rx="3.5" fill="currentColor" />
      </svg>
      <svg v-else-if="stars > 0" class="ico tick" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span v-else class="node-go">GO</span>
      <span v-if="stars > 0" class="badge" :aria-label="`${stars} 星`">
        <svg
          v-for="s in 3"
          :key="s"
          class="badge-star"
          :class="{ on: s <= stars }"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            d="M12 2.2l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.3 6.1 20.4l1.2-6.6L2.4 9.2l6.7-.9z"
            fill="currentColor"
          />
        </svg>
      </span>
    </button>
    <span class="node-title">{{ title }}</span>
  </div>
</template>

<style scoped>
.node-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  position: relative;
  z-index: 1;
}
.node {
  position: relative;
  width: var(--node);
  height: var(--node);
  border: none;
  border-radius: 50%;
  /* 顶部高光 + 主体渐变，比纯色更有糖果质感 */
  background: linear-gradient(180deg, #7ce82a 0%, var(--primary) 58%, #4fc400 100%);
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 7px 0 var(--primary-dark), inset 0 3px 0 rgba(255, 255, 255, 0.5),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.node:active {
  transform: translateY(5px);
  box-shadow: 0 2px 0 var(--primary-dark), inset 0 3px 0 rgba(255, 255, 255, 0.5),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
}
.node.locked {
  background: linear-gradient(180deg, #f2f2f2 0%, #e8e8e8 100%);
  color: #b6b6b6;
  box-shadow: 0 7px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.7);
}
.node.locked:active { box-shadow: 0 2px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.7); }
/* 当前可玩关卡：向外扩散的呼吸光圈，引导孩子点下一关 */
.node.next::after {
  content: '';
  position: absolute;
  inset: -9px;
  border-radius: 50%;
  border: 4px solid var(--primary);
  animation: node-pulse 1.9s ease-out infinite;
  pointer-events: none;
}
@keyframes node-pulse {
  0% { transform: scale(0.9); opacity: 0.6; }
  70% { transform: scale(1.22); opacity: 0; }
  100% { transform: scale(1.22); opacity: 0; }
}
/* 图标与字号跟随节点直径，手机档自动等比缩小 */
.node-go { font-size: calc(var(--node) * 0.24); font-weight: 900; letter-spacing: 1px; }
.ico { width: calc(var(--node) * 0.44); height: calc(var(--node) * 0.44); }
.ico.lock { width: calc(var(--node) * 0.35); height: calc(var(--node) * 0.35); }
/* 星数徽章：三颗小星星，未获得的留灰，收集感更强 */
.badge {
  position: absolute;
  top: -13px;
  right: -16px;
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 4px 8px;
  border-radius: 999px;
  background: var(--surface);
  border: 2px solid var(--border);
  box-shadow: 0 3px 0 var(--border);
}
.badge-star { width: 15px; height: 15px; color: #dedede; }
.badge-star.on { color: var(--yellow); }
.node-title {
  margin-top: 2px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
  font-size: calc(var(--node) * 0.2);
  font-weight: 800;
  color: var(--ink-soft);
  white-space: nowrap;
}
</style>
