<script setup lang="ts">
// Diagnose.vue — 连通性诊断
import { ref, computed } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'
import { useToast } from '@/composables/useToast'
import type { DiagnoseResult } from '@/types/models'

const dashboard = useDashboardStore()
const toast = useToast()

interface HistoryEntry {
  id: number
  mode: 'direct' | 'proxy'
  result: DiagnoseResult
  proxyName?: string
  timestamp: number
}

const history = ref<HistoryEntry[]>([])
const testing = ref<{ direct: boolean; proxy: boolean }>({ direct: false, proxy: false })
let seq = 0

const proxyUrl = computed(() => dashboard.config.httpProxy || dashboard.config.httpsProxy)
const proxyName = computed(() => dashboard.matchedTag?.name || '自定义代理')

async function runTest(mode: 'direct' | 'proxy') {
  if (mode === 'proxy' && !proxyUrl.value) {
    toast.warning('当前未设置代理，请先在「代理标签」中启用')
    return
  }
  testing.value[mode] = true
  try {
    // 测试前先刷新 git 配置（确保拿到最新代理）
    await dashboard.refresh()
    const result = await window.api.diag.pingGithub({
      useProxy: mode === 'proxy',
      proxyUrl: mode === 'proxy' ? proxyUrl.value! : undefined
    })
    const entry: HistoryEntry = {
      id: ++seq,
      mode,
      result,
      proxyName: mode === 'proxy' ? proxyName.value : undefined,
      timestamp: Date.now()
    }
    history.value.unshift(entry)
    // 仅保留最近 5 条
    if (history.value.length > 5) history.value.length = 5

    if (result.ok) {
      toast.success(`${mode === 'proxy' ? '代理' : '直连'}测试成功 (${result.latencyMs}ms)`)
    } else {
      toast.warning(`${mode === 'proxy' ? '代理' : '直连'}测试失败: ${result.error}`)
    }
  } catch (err) {
    toast.fromError(err, '诊断失败')
  } finally {
    testing.value[mode] = false
  }
}

function formatResult(entry: HistoryEntry): string {
  const r = entry.result
  if (r.ok) return `${r.latencyMs}ms`
  if (r.error === 'timeout') return '超时 (5s)'
  return r.error || '失败'
}

function resultClass(entry: HistoryEntry): string {
  return entry.result.ok ? 'text-mint' : 'text-rose'
}

function resultIcon(entry: HistoryEntry): string {
  return entry.result.ok ? '✓' : '✗'
}
</script>

<template>
  <div class="diagnose-view">
    <div class="page-header">
      <div>
        <h2 class="page-title">
          <span class="mono text-cyan">~/</span>连通性诊断
        </h2>
        <p class="page-subtitle">检测 github.com 是否可达，对比直连与代理</p>
      </div>
    </div>

    <!-- 测试按钮区 -->
    <div class="test-actions">
      <button
        class="btn btn-secondary test-btn"
        :disabled="testing.direct"
        @click="runTest('direct')"
      >
        <div class="test-btn-content">
          <div class="test-btn-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M12 2a10 10 0 100 20 10 10 0 000-20zM2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20" stroke-linecap="round"/>
            </svg>
          </div>
          <div class="test-btn-text">
            <div class="test-btn-label">直连测试</div>
            <div class="test-btn-desc">不使用代理，直接访问 github.com</div>
          </div>
          <div v-if="testing.direct" class="loading-dots"><span></span><span></span><span></span></div>
        </div>
      </button>

      <button
        class="btn btn-primary test-btn"
        :disabled="testing.proxy || !proxyUrl"
        @click="runTest('proxy')"
      >
        <div class="test-btn-content">
          <div class="test-btn-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="test-btn-text">
            <div class="test-btn-label">代理测试</div>
            <div class="test-btn-desc">通过 {{ proxyName }} 访问 github.com</div>
          </div>
          <div v-if="testing.proxy" class="loading-dots"><span></span><span></span><span></span></div>
        </div>
      </button>
    </div>

    <!-- 当前代理状态 -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">当前代理</span>
      </div>
      <div class="proxy-status">
        <div v-if="!dashboard.gitAvailable" class="text-rose mono">
          git 未安装
        </div>
        <div v-else-if="proxyUrl" class="proxy-status-active">
          <span class="status-dot active"></span>
          <span class="mono text-mint">{{ proxyUrl }}</span>
          <span v-if="dashboard.matchedTag" class="badge badge-mint">{{ dashboard.matchedTag.name }}</span>
        </div>
        <div v-else class="proxy-status-none">
          <span class="status-dot warning"></span>
          <span class="text-amber">未设置代理</span>
          <span class="text-tertiary">·</span>
          <span class="text-tertiary">直连模式</span>
        </div>
      </div>
    </div>

    <!-- 历史记录 -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">测试历史</span>
        <span class="badge badge-muted">{{ history.length }}/5</span>
      </div>

      <div v-if="history.length === 0" class="history-empty">
        <div class="text-tertiary">尚未执行测试</div>
      </div>

      <div v-else class="history-list">
        <div
          v-for="entry in history"
          :key="entry.id"
          class="history-row stagger-item"
        >
          <div class="history-mode">
            <span class="badge" :class="entry.mode === 'proxy' ? 'badge-cyan' : 'badge-amber'">
              {{ entry.mode === 'proxy' ? 'PROXY' : 'DIRECT' }}
            </span>
            <span v-if="entry.proxyName" class="text-tertiary text-xs">{{ entry.proxyName }}</span>
          </div>
          <div class="history-result" :class="resultClass(entry)">
            <span class="result-icon">{{ resultIcon(entry) }}</span>
            <span class="mono">{{ formatResult(entry) }}</span>
          </div>
          <div class="history-time mono text-muted">
            {{ new Date(entry.timestamp).toLocaleTimeString('zh-CN') }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.diagnose-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 900px;
}

.page-header {
  padding-bottom: var(--space-5);
  border-bottom: 1px solid var(--border-subtle);
}

.page-title {
  font-family: var(--font-mono);
  font-size: var(--text-2xl);
  font-weight: var(--weight-bold);
  color: var(--text-primary);
  letter-spacing: -0.02em;
}

.page-subtitle {
  margin-top: var(--space-2);
  font-size: var(--text-base);
  color: var(--text-tertiary);
}

.test-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-4);
}

.test-btn {
  padding: var(--space-5);
  height: auto;
  justify-content: flex-start;
}

.test-btn-content {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  width: 100%;
}

.test-btn-icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.05);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.test-btn-text {
  flex: 1;
  text-align: left;
}

.test-btn-label {
  font-size: var(--text-md);
  font-weight: var(--weight-semibold);
}

.test-btn-desc {
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  margin-top: 2px;
  font-weight: var(--weight-regular);
}

.proxy-status {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.proxy-status-active,
.proxy-status-none {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.history-empty {
  padding: var(--space-8);
  text-align: center;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.history-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.history-mode {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.history-result {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: var(--weight-semibold);
}

.result-icon {
  font-size: var(--text-md);
  font-family: var(--font-mono);
}

.history-time {
  font-size: var(--text-xs);
}
</style>
