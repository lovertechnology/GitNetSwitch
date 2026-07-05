// dashboardStore — 当前 git 全局配置 + 代理标签 + 活跃标签
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { GitGlobalConfig, ProxyTag } from '@/types/models'

export const useDashboardStore = defineStore('dashboard', () => {
  const config = ref<GitGlobalConfig>({
    userName: null,
    userEmail: null,
    httpProxy: null,
    httpsProxy: null
  })
  const proxyTags = ref<ProxyTag[]>([])
  const activeTagId = ref<string | null>(null)
  const loading = ref(false)
  const gitAvailable = ref(true)
  const gitErrorMessage = ref<string | null>(null)

  const activeTag = computed(() =>
    proxyTags.value.find((t) => t.id === activeTagId.value) ?? null
  )

  const hasProxy = computed(
    () => Boolean(config.value.httpProxy) || Boolean(config.value.httpsProxy)
  )

  // 匹配当前 gitconfig 代理的标签（若无活跃标签，但代理已设置，尝试匹配）
  const matchedTag = computed(() => {
    if (activeTag.value) return activeTag.value
    const url = config.value.httpProxy || config.value.httpsProxy
    if (!url) return null
    return proxyTags.value.find((t) => t.url === url) ?? null
  })

  async function refresh() {
    loading.value = true
    gitAvailable.value = true
    gitErrorMessage.value = null
    try {
      const [cfg, tags] = await Promise.all([
        window.api.git.getConfig(),
        window.api.proxy.list()
      ])
      config.value = cfg
      proxyTags.value = tags
    } catch (err) {
      const e = err as { code?: string; message?: string }
      if (e.code === 'GIT_NOT_FOUND') {
        gitAvailable.value = false
        gitErrorMessage.value = e.message || '未检测到 git'
      } else {
        gitErrorMessage.value = e.message || '加载配置失败'
      }
    } finally {
      loading.value = false
    }
  }

  async function refreshActive() {
    try {
      const tags = await window.api.proxy.list()
      proxyTags.value = tags
    } catch {
      // 静默失败，refresh 时已报错
    }
  }

  function setActiveId(id: string | null) {
    activeTagId.value = id
  }

  function updateProxyInConfig(url: string | null) {
    config.value.httpProxy = url
    config.value.httpsProxy = url
  }

  function updateUser(name: string, email: string) {
    config.value.userName = name
    config.value.userEmail = email
  }

  return {
    config,
    proxyTags,
    activeTagId,
    activeTag,
    hasProxy,
    matchedTag,
    loading,
    gitAvailable,
    gitErrorMessage,
    refresh,
    refreshActive,
    setActiveId,
    updateProxyInConfig,
    updateUser
  }
})
