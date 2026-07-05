<script setup lang="ts">
// AppSidebar — 左侧导航
import { useRoute } from 'vue-router'
import { computed } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'

const route = useRoute()
const dashboard = useDashboardStore()

const navItems = [
  { name: 'dashboard', label: '仪表盘', path: '/dashboard', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z' },
  { name: 'proxies', label: '代理标签', path: '/proxies', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
  { name: 'account', label: '账户管理', path: '/account', icon: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z' },
  { name: 'diagnose', label: '连通性诊断', path: '/diagnose', icon: 'M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8' }
]

const proxyStatus = computed(() => {
  if (!dashboard.gitAvailable) return { kind: 'error', text: 'git 缺失' }
  if (dashboard.hasProxy) return { kind: 'active', text: '代理已启用' }
  return { kind: 'warning', text: '直连模式' }
})
</script>

<template>
  <aside class="app-sidebar">
    <div class="brand">
      <div class="brand-mark">G</div>
      <div class="brand-text">
        <span class="brand-name">GitNetSwitch</span>
        <span class="brand-sub">v0.1.0</span>
      </div>
    </div>

    <ul class="nav-list">
      <li v-for="item in navItems" :key="item.name" class="nav-item">
        <router-link :to="item.path" class="nav-link" active-class="router-link-active">
          <span class="nav-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path :d="item.icon" />
            </svg>
          </span>
          <span class="nav-label">{{ item.label }}</span>
        </router-link>
      </li>
    </ul>

    <div class="nav-terminal">
      <div><span class="nav-terminal-prompt">$</span> git status</div>
      <div :class="proxyStatus.kind === 'error' ? 'text-rose' : proxyStatus.kind === 'active' ? 'text-mint' : 'text-amber'">
        → {{ proxyStatus.text }}<span class="nav-terminal-cursor"></span>
      </div>
    </div>
  </aside>
</template>
