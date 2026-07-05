<script setup lang="ts">
// ProxyTagItem — 代理标签行
import type { ProxyTag } from '@/types/models'

interface Props {
  tag: ProxyTag
  isActive: boolean
}

defineProps<Props>()
const emit = defineEmits<{
  enable: [id: string]
  edit: [tag: ProxyTag]
  delete: [id: string]
}>()
</script>

<template>
  <div class="proxy-tag-item" :class="{ active: isActive }">
    <div class="tag-info">
      <div class="tag-name-row">
        <span class="tag-name">{{ tag.name }}</span>
        <span v-if="isActive" class="badge badge-mint">
          <span class="status-dot active" style="margin-right: 4px;"></span>
          已启用
        </span>
      </div>
      <div class="tag-url mono">{{ tag.url }}</div>
      <div class="tag-meta mono">
        <span class="badge badge-muted">{{ tag.protocol }}</span>
        <span class="text-tertiary">· {{ new Date(tag.createdAt).toLocaleString('zh-CN') }}</span>
      </div>
    </div>

    <div class="tag-actions">
      <button
        v-if="!isActive"
        class="btn btn-primary btn-xs"
        @click="emit('enable', tag.id)"
      >
        启用
      </button>
      <button
        class="btn btn-ghost btn-xs"
        @click="emit('edit', tag)"
      >
        编辑
      </button>
      <button
        class="btn btn-danger btn-xs"
        @click="emit('delete', tag.id)"
      >
        删除
      </button>
    </div>
  </div>
</template>

<style scoped>
.proxy-tag-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) var(--space-5);
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  transition: all var(--dur-base) var(--ease-out);
}

.proxy-tag-item:hover {
  border-color: var(--border-default);
  background: rgba(0, 0, 0, 0.3);
}

.proxy-tag-item.active {
  border-color: rgba(92, 242, 160, 0.3);
  background: linear-gradient(90deg, var(--accent-mint-dim) 0%, transparent 60%);
}

.tag-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.tag-name-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.tag-name {
  font-size: var(--text-md);
  font-weight: var(--weight-semibold);
  color: var(--text-primary);
}

.tag-url {
  font-size: var(--text-sm);
  color: var(--accent-cyan);
  word-break: break-all;
}

.tag-meta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-xs);
}

.tag-actions {
  display: flex;
  gap: var(--space-2);
  flex-shrink: 0;
  margin-left: var(--space-4);
}
</style>
