import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

/** Vite 构建与 Vitest 测试统一配置 */
export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
