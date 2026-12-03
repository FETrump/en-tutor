<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * 底部主导航：只在会显示 tabbar 的主页面挂载。
 * 关卡与结算页不显示，避免答题时误触离开。
 */
const TAB_ITEMS = [
  { key: 'home', path: '/', label: '首页' },
  { key: 'phonics', path: '/phonics', label: '音标' },
  { key: 'profile', path: '/profile', label: '我的' },
] as const

const route = useRoute()
const router = useRouter()

/** 用路由名判断高亮，/level 等子页面不会误亮某个 tab */
const activeKey = computed(() => (typeof route.name === 'string' ? route.name : ''))

function go(path: string): void {
  if (route.path !== path) router.push(path)
}
</script>

<template>
  <nav class="tabbar" aria-label="主导航">
    <div class="tabbar-inner">
      <button
        v-for="tab in TAB_ITEMS"
        :key="tab.key"
        class="tab"
        :class="{ active: activeKey === tab.key }"
        :aria-label="tab.label"
        :aria-current="activeKey === tab.key ? 'page' : undefined"
        @click="go(tab.path)"
      >
        <span class="tab-icon" aria-hidden="true">
          <!-- 首页：小房子 -->
          <svg v-if="tab.key === 'home'" viewBox="0 0 24 24">
            <path
              d="M3.6 10.4 12 3.4l8.4 7v8.1a1.5 1.5 0 0 1-1.5 1.5H5.1a1.5 1.5 0 0 1-1.5-1.5z"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linejoin="round"
            />
            <path d="M9.4 20v-5.4h5.2V20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" />
          </svg>
          <!-- 音标：大写 A + 声波，和字母/发音主题对应 -->
          <svg v-else-if="tab.key === 'phonics'" viewBox="0 0 24 24">
            <path
              d="M4.2 19.2 9.4 5.2h1.8l5.2 14M6.4 14.6h7.6"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path d="M18.4 9.2a4.2 4.2 0 0 1 0 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          <!-- 我的：小朋友头像 -->
          <svg v-else viewBox="0 0 24 24">
            <circle cx="12" cy="8" r="3.8" fill="none" stroke="currentColor" stroke-width="2.2" />
            <path
              d="M4.6 20.4c.6-3.9 3.7-6.2 7.4-6.2s6.8 2.3 7.4 6.2"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
            />
          </svg>
        </span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  background: var(--surface);
  border-top: 2px solid var(--border);
  /* 底部安全区：横屏 iPad 与刘海屏都不被手势条遮挡 */
  padding-bottom: env(safe-area-inset-bottom);
  box-shadow: 0 -4px 16px rgba(60, 60, 60, 0.06);
}
.tabbar-inner {
  display: flex;
  max-width: 860px;
  height: var(--tabbar);
  margin: 0 auto;
  /* 横屏刘海屏的左右安全区 */
  padding-right: max(8px, env(safe-area-inset-right));
  padding-left: max(8px, env(safe-area-inset-left));
}
/* 每个 tab 撑满整条高度，点按区远大于 80px */
.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--ink-soft);
  font-family: inherit;
  cursor: pointer;
  border-radius: 16px;
  transition: color 0.12s ease, transform 0.08s ease;
}
.tab:active { transform: translateY(2px); }
.tab-icon {
  display: grid;
  place-items: center;
  /* 选中时图标底下一团浅绿，像多邻国的当前 tab */
  width: 58px;
  height: 40px;
  border-radius: 12px;
  transition: background 0.12s ease;
}
.tab-icon svg { width: 30px; height: 30px; }
.tab.active { color: var(--primary); }
.tab.active .tab-icon { background: var(--primary-soft); }
.tab:focus-visible { outline: 3px solid var(--primary); outline-offset: -3px; }
</style>
