import { createApp } from 'vue'
import '@fontsource/baloo-2/700.css'
import '@fontsource/baloo-2/800.css'
import './style.css'
import App from './App.vue'
import router from './router'

createApp(App).use(router).mount('#app')
