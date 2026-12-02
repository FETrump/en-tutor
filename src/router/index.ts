import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import LevelView from '../views/LevelView.vue'

/** hash 模式：GitHub Pages 静态托管下无需服务端路由重写 */
export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/level/:id', name: 'level', component: LevelView },
    { path: '/result/:id', name: 'result', component: () => import('../views/ResultView.vue') },
    { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue') },
  ],
})
