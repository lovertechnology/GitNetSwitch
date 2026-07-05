<script setup lang="ts">
// AppHeader — 顶部状态条
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDashboardStore } from '@/stores/dashboard'

const route = useRoute()
const dashboard = useDashboardStore()

const pageTitle = computed(() => (route.meta.title as string) || 'GitNetSwitch')

const proxyStatus = computed(() => {
  if (!dashboard.gitAvailable) {
    return { dot: 'error', label: 'git 未安装', color: 'text-rose' }
  }
  if (dashboard.hasProxy) {
    const tag = dashboard.matchedTag
    return {
      dot: 'active',
      label: tag ? tag.name : dashboard.config.httpProxy || '自定义代理',
      color: 'text-mint'
    }
  }
  return { dot: 'warning', label: '直连', color: 'text-amber' }
})

const gitUser = computed(() => {
  const name = dashboard.config.userName
  const email = dashboard.config.userEmail
  if (!name && !email) return '未配置'
  return name && email ? `${name} <${email}>` : name || email
})
</script>

<template>
  <header class="app-header">
    <div class="header-title">
      <span class="header-title-text">{{ pageTitle }}</span>
      <span class="header-title-path">~/{{ route.name }}</span>
    </div>

    <div class="header-status">
      <div class="status-pill">
        <span class="status-dot" :class="proxyStatus.dot"></span>
        <span class="text-tertiary">proxy:</span>
        <span :class="proxyStatus.color" class="mono">{{ proxyStatus.label }}</span>
      </div>
      <div class="status-pill">
        <span class="text-tertiary">user:</span>
        <span class="mono">{{ gitUser }}</span>
      </div>
    </div>
  </header>
</template>
