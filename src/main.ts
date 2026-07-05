// 渲染进程入口
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import './assets/styles/main.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')

// 全局错误捕获
app.config.errorHandler = (err) => {
  console.error('[App Error]', err)
}
