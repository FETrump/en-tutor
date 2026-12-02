<script setup lang="ts">
import { ref } from 'vue'

/** 关卡地图节点：圆形大按钮，锁定态显示锁，完成态显示星星数 */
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
  <div class="node-wrap" :class="{ offset: Number(levelId.replace(/\D/g, '')) % 2 === 0 }">
    <button class="node candy-btn" :class="{ shake: shaking, done: stars > 0 }" @click="tap">
      <span v-if="!unlocked" class="node-ico">🔒</span>
      <span v-else-if="stars > 0" class="node-stars">{{ '⭐'.repeat(stars) }}</span>
      <span v-else class="node-go">GO</span>
    </button>
    <span class="node-title">{{ title }}</span>
  </div>
</template>

<style scoped>
.node-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  position: relative;
  z-index: 1;
}
/* 蜿蜒路径：偶数节点右移形成 S 形 */
.node-wrap.offset { transform: translateX(160px); }
.node {
  width: 130px;
  height: 130px;
  border-radius: 50%;
  background: var(--candy-yellow);
  color: #7a5b00;
  font-size: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.node.done { background: var(--candy-green); color: #fff; }
.node-ico { filter: grayscale(0.2); }
.node-stars { font-size: 26px; letter-spacing: 2px; }
.node-title { font-size: 26px; color: #5b4a3f; background: rgba(255,255,255,0.8); padding: 4px 20px; border-radius: 999px; }
</style>
