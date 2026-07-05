<script setup lang="ts">
// ProxyForm — 新建/编辑代理表单
import { ref, reactive, computed, watch } from 'vue'
import type { ProxyTag, ProxyProtocol } from '@/types/models'

interface Props {
  existing?: ProxyTag | null
}

const props = defineProps<Props>()
const emit = defineEmits<{
  submit: [data: { name: string; url: string; protocol: ProxyProtocol; id?: string }]
  cancel: []
}>()

const PROXY_URL_RE = /^https?:\/\/[^\s]+:\d+$/

const form = reactive({
  name: '',
  url: '',
  protocol: 'http' as ProxyProtocol
})

const errors = reactive({
  name: '',
  url: ''
})

// 编辑模式预填
watch(
  () => props.existing,
  (tag) => {
    if (tag) {
      form.name = tag.name
      form.url = tag.url
      form.protocol = tag.protocol
    } else {
      form.name = ''
      form.url = ''
      form.protocol = 'http'
    }
    errors.name = ''
    errors.url = ''
  },
  { immediate: true }
)

const isEdit = computed(() => Boolean(props.existing))

function validate(): boolean {
  errors.name = ''
  errors.url = ''
  if (!form.name.trim()) {
    errors.name = '请输入标签名称'
  }
  if (!form.url.trim()) {
    errors.url = '请输入代理 URL'
  } else if (!PROXY_URL_RE.test(form.url)) {
    errors.url = '格式应为 http://host:port'
  }
  return !errors.name && !errors.url
}

function handleSubmit() {
  if (!validate()) return
  emit('submit', {
    name: form.name.trim(),
    url: form.url.trim(),
    protocol: form.protocol,
    id: props.existing?.id
  })
}
</script>

<template>
  <form class="proxy-form" @submit.prevent="handleSubmit">
    <div class="form-group">
      <label class="form-label">标签名称</label>
      <input
        v-model="form.name"
        class="input"
        placeholder="如：公司 VPN、Clash、V2Ray"
        :class="{ error: errors.name }"
      />
      <span v-if="errors.name" class="form-error">{{ errors.name }}</span>
    </div>

    <div class="form-group">
      <label class="form-label">代理 URL</label>
      <input
        v-model="form.url"
        class="input mono"
        placeholder="http://127.0.0.1:7890"
        :class="{ error: errors.url }"
      />
      <span v-if="errors.url" class="form-error">{{ errors.url }}</span>
    </div>

    <div class="form-group">
      <label class="form-label">协议</label>
      <select v-model="form.protocol" class="select mono">
        <option value="http">http</option>
        <option value="https">https</option>
      </select>
    </div>

    <div class="proxy-form-actions">
      <button type="button" class="btn btn-ghost btn-sm" @click="emit('cancel')">取消</button>
      <button type="submit" class="btn btn-primary btn-sm">
        {{ isEdit ? '保存' : '添加' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.proxy-form {
  display: flex;
  flex-direction: column;
}

.proxy-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
</style>
