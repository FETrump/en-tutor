import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import LevelView from '../views/LevelView.vue'

/** hash 模式：GitHub Pages 静态托管下无需服务端路由重写 */
export default createRouter({
  history: createWebHashHistory(),
  routes: [
    // meta.tabbar：主页面显示底部导航；答题与结算页不显示，避免误触离开
    { path: '/', name: 'home', component: HomeView, meta: { tabbar: true } },
    { path: '/phonics', name: 'phonics', component: () => import('../views/PhonicsView.vue'), meta: { tabbar: true } },
    { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue'), meta: { tabbar: true } },
    { path: '/level/:id', name: 'level', component: LevelView },
    { path: '/result/:id', name: 'result', component: () => import('../views/ResultView.vue') },
    { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue') },
  ],
})
