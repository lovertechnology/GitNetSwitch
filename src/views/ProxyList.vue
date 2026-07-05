<script setup lang="ts">
// ProxyList.vue — 代理标签管理
import { ref, computed } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'
import { useToast } from '@/composables/useToast'
import ProxyForm from '@/components/ProxyForm.vue'
import ProxyTagItem from '@/components/ProxyTagItem.vue'
import type { ProxyTag } from '@/types/models'

const dashboard = useDashboardStore()
const toast = useToast()

const showForm = ref(false)
const editingTag = ref<ProxyTag | null>(null)

// 当前活跃标签 id（来自 gitconfig 匹配）
const activeId = computed(() => dashboard.matchedTag?.id ?? dashboard.activeTagId)

async function enableTag(id: string) {
  const tag = dashboard.proxyTags.find((t) => t.id === id)
  if (!tag) return
  try {
    // 事务性：先设置 git 代理，成功后再更新 activeId
    await window.api.git.setProxy('both', tag.url)
    await window.api.proxy.setActive(id)
    dashboard.updateProxyInConfig(tag.url)
    dashboard.setActiveId(id)
    toast.success(`已启用代理: ${tag.name}`)
  } catch (err) {
    // 失败回滚：尝试 unset 已写入的 http.proxy
    try {
      await window.api.git.unsetProxy('both')
      await window.api.proxy.clearActive()
    } catch {
      // 回滚失败，提示用户手动重置
      toast.error('代理设置可能不一致，建议点击「一键重置」')
      return
    }
    toast.fromError(err, '启用代理失败')
  }
}

async function deleteTag(id: string) {
  if (!confirm('确定删除这个代理标签？')) return
  try {
    await window.api.proxy.delete(id)
    await dashboard.refreshActive()
    toast.success('已删除')
  } catch (err) {
    toast.fromError(err, '删除失败')
  }
}

function startCreate() {
  editingTag.value = null
  showForm.value = true
}

function startEdit(tag: ProxyTag) {
  editingTag.value = tag
  showForm.value = true
}

async function handleSubmit(data: {
  name: string
  url: string
  protocol: 'http' | 'https'
  id?: string
}) {
  try {
    await window.api.proxy.save(data)
    await dashboard.refreshActive()
    showForm.value = false
    editingTag.value = null
    toast.success(data.id ? '已保存' : '已添加')
  } catch (err) {
    toast.fromError(err, '保存失败')
  }
}

async function resetAll() {
  if (!confirm('确定重置 git 全局代理？')) return
  try {
    await window.api.git.unsetProxy('both')
    await window.api.proxy.clearActive()
    dashboard.updateProxyInConfig(null)
    dashboard.setActiveId(null)
    toast.success('代理已重置')
  } catch (err) {
    toast.fromError(err, '重置失败')
  }
}
</script>

<template>
  <div class="proxy-list-view">
    <div class="page-header">
      <div>
        <h2 class="page-title">
          <span class="mono text-cyan">~/</span>代理标签
        </h2>
        <p class="page-subtitle">保存多个代理配置，一键切换</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-danger btn-sm" @click="resetAll" :disabled="!dashboard.hasProxy">
          重置代理
        </button>
        <button class="btn btn-primary" @click="startCreate">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M12 5v14M5 12h14" stroke-linecap="round"/>
          </svg>
          新建代理
        </button>
      </div>
    </div>

    <!-- 表单卡片 -->
    <transition name="page">
      <div v-if="showForm" class="card form-card">
        <div class="card-header">
          <span class="card-title">{{ editingTag ? '编辑代理' : '新建代理' }}</span>
        </div>
        <ProxyForm
          :existing="editingTag"
          @submit="handleSubmit"
          @cancel="showForm = false"
        />
      </div>
    </transition>

    <!-- 代理列表 -->
    <div class="tag-list">
      <div v-if="dashboard.proxyTags.length === 0 && !showForm" class="empty-state">
        <div class="empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div class="empty-title">暂无代理标签</div>
        <div class="empty-desc">点击右上角「新建代理」开始添加</div>
      </div>

      <ProxyTagItem
        v-for="(tag, idx) in dashboard.proxyTags"
        :key="tag.id"
        :tag="tag"
        :is-active="tag.id === activeId"
        :style="{ animationDelay: `${idx * 50}ms` }"
        class="stagger-item"
        @enable="enableTag"
        @edit="startEdit"
        @delete="deleteTag"
      />
    </div>
  </div>
</template>

<style scoped>
.proxy-list-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 900px;
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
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

.page-actions {
  display: flex;
  gap: var(--space-2);
}

.form-card {
  animation: slide-down var(--dur-base) var(--ease-out);
}

@keyframes slide-down {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-12) var(--space-6);
  text-align: center;
}

.empty-icon {
  color: var(--text-muted);
  opacity: 0.5;
}

.empty-title {
  font-size: var(--text-md);
  font-weight: var(--weight-semibold);
  color: var(--text-secondary);
}

.empty-desc {
  font-size: var(--text-sm);
  color: var(--text-muted);
}
</style>
