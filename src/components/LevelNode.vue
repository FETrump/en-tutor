<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { assetURL } from '../utils/asset'

/**
 * 关卡地图节点：单元色 3D 糖果钮，中间显示关卡图标。
 * 未解锁时图标灰调并带小锁徽章；已通关显示对勾与星数。
 */
const props = defineProps<{
  levelId: string
  title: string
  /** /emoji/*.svg 本地图片，或 "A"、"Aa" 这类短文本 */
  icon: string
  /** 所属单元主色，驱动节点渐变与光圈 */
  unitColor: string
  stars: number
  unlocked: boolean
}>()
const emit = defineEmits<{ open: [levelId: string] }>()
const shaking = shallowRef(false)

/** 以 / 开头视为图片路径，其余按短文本图标渲染 */
const isImageIcon = computed(() => props.icon.startsWith('/'))
const iconSrc = computed(() => (isImageIcon.value ? assetURL(props.icon) : ''))
const iconText = computed(() => props.icon.slice(0, 2))
/** 卡通字母配色：按首字母序号轮换 5 套颜色，同一字母始终同色 */
const letterTone = computed(() => `tone-${(props.icon.codePointAt(0) ?? 0) % 5}`)

/**
 * 浅色单元底下白色文字对比度不足，改用深色字。
 * 用 sRGB 感知亮度判断，阈值 186 覆盖黄色、浅绿等主色。
 */
const iconInk = computed(() => (isLightColor(props.unitColor) ? '#3c3c3c' : '#ffffff'))

function isLightColor(hex: string): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!match) return false
  const value = Number.parseInt(match[1], 16)
  const r = (value >> 16) & 0xff
  const g = (value >> 8) & 0xff
  const b = value & 0xff
  return 0.299 * r + 0.587 * g + 0.114 * b > 186
}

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
      :style="{ '--unit': unitColor, '--icon-ink': iconInk }"
      :aria-label="unlocked ? title : `${title}（未解锁）`"
      @click="tap"
    >
      <span class="node-icon" :class="{ 'image-icon': isImageIcon }">
        <img v-if="isImageIcon" class="node-img" :src="iconSrc" alt="" draggable="false" />
        <span
          v-else
          class="node-text"
          :class="letterTone"
          aria-hidden="true"
        >{{ iconText }}</span>
      </span>
      <span v-if="!unlocked" class="corner-badge lock-badge" aria-hidden="true">
        <svg class="lock-ico" viewBox="0 0 24 24">
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <rect x="5.5" y="10" width="13" height="9.5" rx="3" fill="currentColor" />
        </svg>
      </span>
      <span v-else-if="stars > 0" class="corner-badge tick-badge" aria-hidden="true">
        <svg class="tick-ico" viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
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
  /* 单元色由 HomeView 传入；缺省回落到主色，保证组件单独挂载也能渲染 */
  --unit: var(--primary);
  --icon-ink: #ffffff;
  position: relative;
  width: var(--node);
  height: var(--node);
  border: none;
  border-radius: 50%;
  /* 底部加深、顶部提亮形成糖果感；旧内核不支持 color-mix 时退回单元纯色 */
  background: var(--unit);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--unit) 55%, #ffffff) 0%,
    var(--unit) 58%,
    color-mix(in srgb, var(--unit) 76%, #000000) 100%
  );
  color: var(--icon-ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow:
    0 7px 0 color-mix(in srgb, var(--unit) 70%, #000000),
    inset 0 3px 0 rgba(255, 255, 255, 0.45),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
  transition: transform 0.08s ease, box-shadow 0.08s ease;
}
.node:focus-visible { outline: 4px solid var(--blue); outline-offset: 4px; }
.node:active {
  transform: translateY(5px);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--unit) 70%, #000000),
    inset 0 3px 0 rgba(255, 255, 255, 0.45),
    inset 0 -6px 0 rgba(0, 0, 0, 0.08);
}
/* 图片图标垫白色内圈，彩色 Twemoji 与单元色不打架 */
.node-icon {
  width: 66%;
  height: 66%;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.node-icon.image-icon {
  background: rgba(255, 255, 255, 0.94);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.07);
}
.node-img { width: 74%; height: 74%; object-fit: contain; }
/* 卡通字母：暖白圆贴纸打底，彩色粗体字母带高光和立体阴影 */
.node-icon:not(.image-icon) {
  background: radial-gradient(circle at 35% 28%, #ffffff 0%, #fff8dc 58%, #ffecb0 100%);
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.08), 0 3px 0 rgba(0, 0, 0, 0.12);
  transform: rotate(-5deg);
}
.node-text {
  font-family: 'Baloo 2', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: calc(var(--node) * 0.36);
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0;
  color: var(--tone, #1cb0f6);
  -webkit-text-stroke: calc(var(--node) * 0.014) #ffffff;
  paint-order: stroke fill;
  text-shadow: 0 3px 0 color-mix(in srgb, var(--tone, #1cb0f6) 55%, #000000), 0 5px 0 rgba(0, 0, 0, 0.1);
}
.node-text.tone-0 { --tone: #1cb0f6; }
.node-text.tone-1 { --tone: #ce82ff; }
.node-text.tone-2 { --tone: #58cc02; }
.node-text.tone-3 { --tone: #ff4b4b; }
.node-text.tone-4 { --tone: #ff9600; }
/* 未解锁：节点灰调，图标仍可见 */
.node.locked {
  background: linear-gradient(180deg, #f6f6f6 0%, #e7e7e7 100%);
  color: #9d9d9d;
  box-shadow: 0 7px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.8);
}
.node.locked:active { box-shadow: 0 2px 0 #d2d2d2, inset 0 3px 0 rgba(255, 255, 255, 0.8); }
.node.locked .node-icon { filter: grayscale(1); opacity: 0.5; }
.node.locked .node-icon:not(.image-icon) {
  background: linear-gradient(180deg, #f6f6f6 0%, #e7e7e7 100%);
  box-shadow: none;
  transform: none;
}
.node.locked .node-text {
  color: #9d9d9d;
  -webkit-text-stroke: 0;
  text-shadow: none;
}
/* 当前可玩关卡：向外扩散的呼吸光圈，引导孩子点下一关 */
.node.next::after {
  content: '';
  position: absolute;
  inset: -9px;
  border-radius: 50%;
  border: 4px solid var(--unit);
  animation: node-pulse 1.9s ease-out infinite;
  pointer-events: none;
}
@keyframes node-pulse {
  0% { transform: scale(0.9); opacity: 0.6; }
  70% { transform: scale(1.22); opacity: 0; }
  100% { transform: scale(1.22); opacity: 0; }
}
/* 角标：未解锁小锁 / 通关对勾 */
.corner-badge {
  position: absolute;
  display: grid;
  place-items: center;
  width: calc(var(--node) * 0.3);
  height: calc(var(--node) * 0.3);
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--border);
  box-shadow: 0 2px 0 var(--border);
}
.lock-badge {
  top: calc(var(--node) * -0.06);
  right: calc(var(--node) * -0.06);
  color: #a3a3a3;
}
.tick-badge {
  right: calc(var(--node) * -0.02);
  bottom: calc(var(--node) * -0.04);
  background: var(--primary);
  border-color: var(--primary-dark);
  color: #ffffff;
  box-shadow: 0 2px 0 var(--primary-dark);
}
.lock-ico { width: 56%; height: 56%; }
.tick-ico { width: 62%; height: 62%; }
/* 星数徽章：三颗小星星，未获得的留灰 */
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
/* 锁定关卡标题同步淡化，但保持可读 */
.node.locked + .node-title {
  color: #a8a8a8;
  background: rgba(255, 255, 255, 0.6);
}
</style>
