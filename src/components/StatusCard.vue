<script setup lang="ts">
// StatusCard — 仪表盘状态卡片（带图标和状态指示）
import { computed } from 'vue'

interface Props {
  label: string
  value: string | null
  hint?: string
  status?: 'active' | 'warning' | 'error' | 'muted'
  mono?: boolean
  icon?: string
  editable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  status: 'muted',
  mono: true,
  icon: '',
  editable: false
})

const emit = defineEmits<{ edit: [] }>()

const statusColor = computed(() => {
  switch (props.status) {
    case 'active': return 'text-mint'
    case 'warning': return 'text-amber'
    case 'error': return 'text-rose'
    default: return 'text-secondary'
  }
})

const dotClass = computed(() => {
  switch (props.status) {
    case 'active': return 'active'
    case 'warning': return 'warning'
    case 'error': return 'error'
    default: return ''
  }
})

const displayValue = computed(() => props.value || '—')
</script>

<template>
  <div class="card card-glow status-card">
    <div class="status-card-header">
      <div class="status-card-label">
        <span v-if="icon" class="status-card-icon" v-html="icon"></span>
        {{ label }}
      </div>
      <div class="status-card-header-actions">
        <span class="status-dot" :class="dotClass"></span>
        <button
          v-if="editable"
          class="edit-btn"
          title="编辑"
          @click="emit('edit')"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="status-card-value" :class="[statusColor, { mono }]">
      {{ displayValue }}
    </div>
    <div v-if="hint" class="status-card-hint">{{ hint }}</div>
  </div>
</template>

<style scoped>
.status-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-5);
}

.status-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.status-card-header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.status-card-label {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  color: var(--text-tertiary);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.status-card-icon {
  width: 14px;
  height: 14px;
  display: inline-flex;
  color: var(--accent-cyan);
}

.status-card-value {
  font-size: var(--text-md);
  font-weight: var(--weight-semibold);
  letter-spacing: -0.01em;
  word-break: break-all;
  line-height: 1.4;
  min-height: 22px;
}

.status-card-hint {
  font-size: var(--text-xs);
  color: var(--text-muted);
  font-family: var(--font-mono);
}

.edit-btn {
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-xs);
  color: var(--text-tertiary);
  cursor: pointer;
  transition: all var(--dur-fast) var(--ease-out);
  padding: 0;
}

.edit-btn:hover {
  background: var(--accent-cyan-dim);
  border-color: rgba(0, 217, 255, 0.3);
  color: var(--accent-cyan);
}
</style>
