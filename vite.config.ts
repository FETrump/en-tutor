import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

/** Vite 构建与 Vitest 统一配置；PWA 产出可离线安装的横屏应用 */
export default defineConfig({
  // 相对路径：本地预览、GitHub Pages 项目子路径（/en-tutor/）与自定义域名均可直接运行
  base: '/en-tutor/',
  server: {
    host: true,
    port: 26121,
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'EN Tutor',
        short_name: 'en',
        lang: 'zh-CN',
        start_url: './',
        display: 'standalone',
        orientation: 'landscape',
        // 与新版浅色主题一致：启动画面浅灰底、状态栏亮绿
        background_color: '#f7f7f7',
        theme_color: '#58cc02',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
