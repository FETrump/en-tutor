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
      :class="{ done: stars > 0, locked: !unlocked, shake: shaking }"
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
      <span v-if="stars > 0" class="badge">{{ stars }}</span>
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
  background: var(--primary);
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 7px 0 var(--primary-dark);
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.node:active { transform: translateY(5px); box-shadow: 0 2px 0 var(--primary-dark); }
.node.locked {
  background: #e8e8e8;
  color: #b0b0b0;
  box-shadow: 0 7px 0 #d2d2d2;
}
.node.locked:active { box-shadow: 0 2px 0 #d2d2d2; }
/* 图标与字号跟随节点直径，手机档自动等比缩小 */
.node-go { font-size: calc(var(--node) * 0.24); font-weight: 900; letter-spacing: 1px; }
.ico { width: calc(var(--node) * 0.44); height: calc(var(--node) * 0.44); }
.ico.lock { width: calc(var(--node) * 0.35); height: calc(var(--node) * 0.35); }
.badge {
  position: absolute;
  top: -8px;
  right: -8px;
  min-width: 34px;
  height: 34px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--yellow);
  color: #8a6a00;
  font-size: 18px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 2px 0 var(--yellow-dark);
}
.node-title {
  font-size: calc(var(--node) * 0.21);
  font-weight: 700;
  color: var(--ink-soft);
}
</style>
