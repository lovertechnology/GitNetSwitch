<script setup lang="ts">
// Account.vue — 账户密码管理
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import { useToast } from '@/composables/useToast'
import { KNOWN_HOSTS } from '@/types/models'
import type { StoredCredential } from '@/types/models'

const toast = useToast()

const credentials = ref<StoredCredential[]>([])
const loading = ref(false)

const form = reactive({
  host: 'github.com',
  customHost: '',
  username: '',
  password: ''
})

const errors = reactive({
  username: '',
  password: ''
})

// "显示密码"状态：host -> { password, timer, tokenType }
const revealed = ref<Map<string, { password: string; tokenType: string; timer: number }>>(new Map())

const hostOptions = [...KNOWN_HOSTS, '自定义']

const actualHost = () => (form.host === '自定义' ? form.customHost.trim() : form.host)

function validate(): boolean {
  errors.username = ''
  errors.password = ''
  if (!form.username.trim()) errors.username = '请输入用户名'
  if (!form.password) errors.password = '请输入密码'
  if (form.host === '自定义' && !form.customHost.trim()) {
    errors.username = '请输入自定义 host'
  }
  return !errors.username && !errors.password
}

async function loadCredentials() {
  loading.value = true
  try {
    credentials.value = await window.api.cred.listHosts()
  } catch (err) {
    toast.fromError(err, '加载凭据失败')
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (!validate()) return
  const host = actualHost()
  if (!host) {
    toast.error('host 不能为空')
    return
  }
  try {
    await window.api.cred.set(host, form.username.trim(), form.password)
    toast.success(`已保存 ${host} 的凭据`)
    // 安全：立即清空密码字段
    form.password = ''
    form.username = ''
    await loadCredentials()
  } catch (err) {
    toast.fromError(err, '保存失败')
  }
}

async function deleteCredential(host: string) {
  if (!confirm(`确定删除 ${host} 的凭据？`)) return
  try {
    await window.api.cred.delete(host)
    revealed.value.delete(host)
    toast.success(`已删除 ${host}`)
    await loadCredentials()
  } catch (err) {
    toast.fromError(err, '删除失败')
  }
}

// 识别 token 类型
function detectTokenType(password: string): { kind: string; label: string; badgeClass: string } {
  if (password.startsWith('gho_')) return { kind: 'oauth', label: 'OAuth Token', badgeClass: 'badge-cyan' }
  if (password.startsWith('ghp_')) return { kind: 'classic-pat', label: 'Classic PAT', badgeClass: 'badge-amber' }
  if (password.startsWith('github_pat_')) return { kind: 'fine-pat', label: 'Fine-grained PAT', badgeClass: 'badge-amber' }
  return { kind: 'unknown', label: '密码', badgeClass: 'badge-muted' }
}

async function revealPassword(host: string) {
  // 已显示则隐藏
  if (revealed.value.has(host)) {
    hidePassword(host)
    return
  }
  try {
    const cred = await window.api.cred.get(host)
    if (!cred) {
      toast.warning('未找到凭据')
      return
    }
    const tokenType = detectTokenType(cred.password)
    const timer = window.setTimeout(() => hidePassword(host), 10000)
    revealed.value.set(host, { password: cred.password, tokenType: tokenType.label, timer })
  } catch (err) {
    toast.fromError(err, '读取失败')
  }
}

function hidePassword(host: string) {
  const entry = revealed.value.get(host)
  if (entry) {
    clearTimeout(entry.timer)
    revealed.value.delete(host)
  }
}

function maskPassword(host: string): string {
  const entry = revealed.value.get(host)
  if (entry) return entry.password
  return '••••••••'
}

onMounted(loadCredentials)
onUnmounted(() => {
  // 清理所有定时器
  revealed.value.forEach((entry) => clearTimeout(entry.timer))
})
</script>

<template>
  <div class="account-view">
    <div class="page-header">
      <div>
        <h2 class="page-title">
          <span class="mono text-cyan">~/</span>账户管理
        </h2>
        <p class="page-subtitle">通过 Windows 凭据管理器管理 git 账户密码</p>
      </div>
    </div>

    <!-- 新增表单 -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">保存凭据</span>
      </div>
      <form class="account-form" @submit.prevent="handleSubmit">
        <div class="form-row">
          <div class="form-group" style="flex: 0 0 200px;">
            <label class="form-label">Host</label>
            <select v-model="form.host" class="select mono">
              <option v-for="h in hostOptions" :key="h" :value="h">{{ h }}</option>
            </select>
          </div>
          <div v-if="form.host === '自定义'" class="form-group">
            <label class="form-label">自定义 host</label>
            <input v-model="form.customHost" class="input mono" placeholder="git.example.com" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">用户名</label>
            <input
              v-model="form.username"
              class="input mono"
              placeholder="your-username"
              :class="{ error: errors.username }"
            />
            <span v-if="errors.username" class="form-error">{{ errors.username }}</span>
          </div>

          <div class="form-group">
            <label class="form-label">密码 / Token</label>
            <input
              v-model="form.password"
              type="password"
              class="input mono"
              placeholder="••••••••"
              :class="{ error: errors.password }"
            />
            <span v-if="errors.password" class="form-error">{{ errors.password }}</span>
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">
            保存凭据
          </button>
        </div>
      </form>
    </div>

    <!-- 已存凭据列表 -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">已存凭据</span>
        <span class="badge badge-muted">{{ credentials.length }}</span>
      </div>

      <div v-if="loading" class="cred-loading">
        <div class="loading-dots"><span></span><span></span><span></span></div>
        <span class="text-tertiary">加载中</span>
      </div>

      <div v-else-if="credentials.length === 0" class="cred-empty">
        <div class="text-tertiary">暂无已存凭据</div>
      </div>

      <div v-else class="cred-list">
        <div
          v-for="cred in credentials"
          :key="cred.host"
          class="cred-row stagger-item"
        >
          <div class="cred-info">
            <div class="cred-host mono">
              <span class="badge badge-cyan">{{ cred.host }}</span>
            </div>
            <div class="cred-user mono">
              <span class="text-tertiary">user:</span>
              <span class="text-secondary">{{ cred.username }}</span>
            </div>
            <div class="cred-pass mono">
              <span class="text-tertiary">pass:</span>
              <span :class="revealed.has(cred.host) ? 'text-mint' : 'text-muted'">
                {{ maskPassword(cred.host) }}
              </span>
              <span
                v-if="revealed.has(cred.host)"
                class="badge"
                :class="detectTokenType(revealed.get(cred.host)!.password).badgeClass"
              >
                {{ revealed.get(cred.host)!.tokenType }}
              </span>
            </div>
          </div>
          <div class="cred-actions">
            <button
              class="btn btn-ghost btn-xs"
              @click="revealPassword(cred.host)"
            >
              {{ revealed.has(cred.host) ? '隐藏' : '显示' }}
            </button>
            <button class="btn btn-danger btn-xs" @click="deleteCredential(cred.host)">
              删除
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 说明 -->
    <div class="card info-card">
      <div class="card-header">
        <span class="card-title">说明</span>
      </div>
      <ul class="info-list">
        <li>凭据保存在 <span class="mono text-cyan">Windows Credential Manager</span> 中</li>
        <li>service 名格式为 <span class="mono text-cyan">git:https://{host}</span>，与 git credential-manager 一致</li>
        <li>保存后，命令行 <span class="mono text-amber">git push</span> / <span class="mono text-amber">git pull</span> 可直接使用</li>
        <li>"显示密码"会在 10 秒后自动隐藏</li>
      </ul>

      <div class="token-info">
        <div class="token-info-title">关于 GitHub Token 类型</div>
        <div class="token-grid">
          <div class="token-item">
            <span class="badge badge-cyan">gho_</span>
            <span class="text-secondary">OAuth Token — GitHub Desktop / git credential-manager 浏览器登录生成</span>
          </div>
          <div class="token-item">
            <span class="badge badge-amber">ghp_</span>
            <span class="text-secondary">Classic PAT — 手动在 GitHub Settings 创建的经典个人访问令牌</span>
          </div>
          <div class="token-item">
            <span class="badge badge-amber">github_pat_</span>
            <span class="text-secondary">Fine-grained PAT — 细粒度个人访问令牌（推荐）</span>
          </div>
        </div>
        <div class="token-note">
          <span class="text-amber">⚠</span>
          GitHub 自 2021 年 8 月起不再支持账户密码进行 git 操作，本地存储的是 Token，不是你的 GitHub 登录密码。
          这是正常行为，git 命令行直接使用此 Token 认证。
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-view {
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

.account-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.form-row {
  display: flex;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.form-row .form-group {
  flex: 1;
  min-width: 200px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--space-2);
}

.cred-loading,
.cred-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-8);
}

.cred-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.cred-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.cred-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.cred-user,
.cred-pass {
  font-size: var(--text-sm);
  word-break: break-all;
}

.cred-actions {
  display: flex;
  gap: var(--space-2);
  flex-shrink: 0;
  margin-left: var(--space-4);
}

.info-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--text-secondary);
  line-height: 1.7;
}

.info-list li {
  padding-left: var(--space-4);
  position: relative;
}

.info-list li::before {
  content: '›';
  position: absolute;
  left: 0;
  color: var(--accent-cyan);
  font-family: var(--font-mono);
}

.token-info {
  margin-top: var(--space-5);
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-subtle);
}

.token-info-title {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--text-secondary);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: var(--space-3);
}

.token-grid {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.token-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  font-size: var(--text-sm);
}

.token-note {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  background: var(--accent-amber-dim);
  border: 1px solid rgba(255, 184, 0, 0.2);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  color: var(--text-secondary);
  line-height: 1.6;
}

.cred-pass {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}
</style>
