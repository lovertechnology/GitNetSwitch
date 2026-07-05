// router — 4 个路由
import { createRouter, createWebHashHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/dashboard', name: 'dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '仪表盘', icon: 'dashboard' } },
    { path: '/proxies', name: 'proxies', component: () => import('@/views/ProxyList.vue'), meta: { title: '代理标签', icon: 'proxy' } },
    { path: '/account', name: 'account', component: () => import('@/views/Account.vue'), meta: { title: '账户管理', icon: 'account' } },
    { path: '/diagnose', name: 'diagnose', component: () => import('@/views/Diagnose.vue'), meta: { title: '连通性诊断', icon: 'diagnose' } }
  ]
})
