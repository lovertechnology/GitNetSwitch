<script setup lang="ts">
// Dashboard.vue — 仪表盘首页
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDashboardStore } from '@/stores/dashboard'
import { useToast } from '@/composables/useToast'
import StatusCard from '@/components/StatusCard.vue'

const dashboard = useDashboardStore()
const toast = useToast()
const router = useRouter()

const proxyDisplay = computed(() => {
  if (!dashboard.gitAvailable) return null
  return dashboard.config.httpProxy || dashboard.config.httpsProxy
})

const proxyStatus = computed<'active' | 'warning' | 'error' | 'muted'>(() => {
  if (!dashboard.gitAvailable) return 'error'
  if (dashboard.hasProxy) return 'active'
  return 'warning'
})

const userStatus = computed<'active' | 'muted'>(() => {
  return dashboard.config.userName ? 'active' : 'muted'
})

async function resetProxy() {
  try {
    await window.api.git.unsetProxy('both')
    await window.api.proxy.clearActive()
    dashboard.updateProxyInConfig(null)
    dashboard.setActiveId(null)
    toast.success('代理已重置')
  } catch (err) {
    toast.fromError(err, '重置代理失败')
  }
}

async function quickDiagnose() {
  router.push('/diagnose')
}

// ===== 用户信息编辑 =====
const showUserModal = ref(false)
const userForm = reactive({
  name: '',
  email: ''
})
const userErrors = reactive({ name: '', email: '' })
const savingUser = ref(false)

// 简单邮箱校验
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function openUserModal() {
  userForm.name = dashboard.config.userName || ''
  userForm.email = dashboard.config.userEmail || ''
  userErrors.name = ''
  userErrors.email = ''
  showUserModal.value = true
}

function validateUserForm(): boolean {
  userErrors.name = ''
  userErrors.email = ''
  if (!userForm.name.trim()) {
    userErrors.name = '请输入用户名'
  }
  if (!userForm.email.trim()) {
    userErrors.email = '请输入邮箱'
  } else if (!EMAIL_RE.test(userForm.email.trim())) {
    userErrors.email = '邮箱格式不正确'
  }
  return !userErrors.name && !userErrors.email
}

async function saveUser() {
  if (!validateUserForm()) return
  savingUser.value = true
  try {
    await window.api.git.setUser(userForm.name.trim(), userForm.email.trim())
    dashboard.updateUser(userForm.name.trim(), userForm.email.trim())
    toast.success('用户信息已更新')
    showUserModal.value = false
  } catch (err) {
    toast.fromError(err, '保存失败')
  } finally {
    savingUser.value = false
  }
}
</script>

<template>
  <div class="dashboard">
    <!-- Git 未安装横幅 -->
    <div v-if="!dashboard.gitAvailable" class="error-banner">
      <span class="error-banner-icon">!</span>
      <div class="error-banner-content">
        <div class="error-banner-title">Git Not Found</div>
        <div class="error-banner-message">{{ dashboard.gitErrorMessage || '请安装 Git for Windows 后重启应用' }}</div>
      </div>
      <a href="https://git-scm.com/download/win" class="btn btn-danger btn-sm" target="_blank">下载 Git</a>
    </div>

    <!-- 顶部欢迎区 -->
    <div class="welcome">
      <div class="welcome-text">
        <h1 class="welcome-title">
          <span class="mono text-cyan">$</span> git status
          <span class="nav-terminal-cursor" style="background: var(--accent-cyan);"></span>
        </h1>
        <p class="welcome-subtitle">实时查看 git 全局配置与代理状态</p>
      </div>
      <div class="welcome-actions">
        <button class="btn btn-danger" @click="resetProxy" :disabled="!dashboard.gitAvailable || !dashboard.hasProxy">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M3 12a9 9 0 109-9M3 4v5h5" />
          </svg>
          一键重置代理
        </button>
        <button class="btn btn-secondary" @click="router.push('/proxies')">
          切换代理
        </button>
        <button class="btn btn-primary" @click="quickDiagnose">
          诊断 github
        </button>
      </div>
    </div>

    <!-- 状态卡片网格 -->
    <div class="status-grid">
      <StatusCard
        label="当前代理"
        :value="proxyDisplay"
        :status="proxyStatus"
        :hint="dashboard.matchedTag ? `标签: ${dashboard.matchedTag.name}` : '未匹配到标签'"
      />
      <StatusCard
        label="http.proxy"
        :value="dashboard.config.httpProxy"
        :status="dashboard.config.httpProxy ? 'active' : 'muted'"
        hint="全局配置"
      />
      <StatusCard
        label="https.proxy"
        :value="dashboard.config.httpsProxy"
        :status="dashboard.config.httpsProxy ? 'active' : 'muted'"
        hint="全局配置"
      />
      <StatusCard
        label="user.name"
        :value="dashboard.config.userName"
        :status="userStatus"
        hint="git commit 作者名（非 GitHub 账户名）"
        :editable="dashboard.gitAvailable"
        @edit="openUserModal"
      />
      <StatusCard
        label="user.email"
        :value="dashboard.config.userEmail"
        :status="userStatus"
        hint="git commit 作者邮箱"
        :editable="dashboard.gitAvailable"
        @edit="openUserModal"
      />
      <StatusCard
        label="代理标签数"
        :value="String(dashboard.proxyTags.length)"
        status="muted"
        :hint="dashboard.activeTag ? `当前: ${dashboard.activeTag.name}` : '无活跃标签'"
        :mono="false"
      />
    </div>

    <!-- 快捷操作区 -->
    <div class="quick-section">
      <div class="card">
        <div class="card-header">
          <span class="card-title">快捷操作</span>
        </div>
        <div class="quick-grid">
          <button class="quick-item" @click="router.push('/proxies')">
            <div class="quick-icon text-cyan">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="quick-text">
              <div class="quick-label">管理代理标签</div>
              <div class="quick-desc">添加、编辑、切换代理</div>
            </div>
          </button>

          <button class="quick-item" @click="router.push('/account')">
            <div class="quick-icon text-amber">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="quick-text">
              <div class="quick-label">管理账户密码</div>
              <div class="quick-desc">Windows 凭据管理器</div>
            </div>
          </button>

          <button class="quick-item" @click="router.push('/diagnose')">
            <div class="quick-icon text-mint">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="quick-text">
              <div class="quick-label">连通性诊断</div>
              <div class="quick-desc">测试 github.com 是否可达</div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- 用户信息编辑模态框 -->
    <teleport to="body">
      <transition name="modal">
        <div v-if="showUserModal" class="modal-overlay" @click.self="showUserModal = false">
          <div class="modal-dialog">
            <div class="modal-header">
              <span class="card-title">编辑 git 用户信息</span>
              <button class="modal-close" @click="showUserModal = false">×</button>
            </div>

            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">user.name</label>
                <input
                  v-model="userForm.name"
                  class="input mono"
                  placeholder="如：your-github-username"
                  :class="{ error: userErrors.name }"
                  @keyup.enter="saveUser"
                />
                <span v-if="userErrors.name" class="form-error">{{ userErrors.name }}</span>
                <span v-else class="form-hint">git commit 作者名，建议填 GitHub 用户名</span>
              </div>

              <div class="form-group">
                <label class="form-label">user.email</label>
                <input
                  v-model="userForm.email"
                  class="input mono"
                  placeholder="如：you@example.com"
                  :class="{ error: userErrors.email }"
                  @keyup.enter="saveUser"
                />
                <span v-if="userErrors.email" class="form-error">{{ userErrors.email }}</span>
                <span v-else class="form-hint">建议填 GitHub 注册邮箱，commit 会显示在 GitHub 头像上</span>
              </div>
            </div>

            <div class="modal-footer">
              <button class="btn btn-ghost btn-sm" @click="showUserModal = false">取消</button>
              <button class="btn btn-primary btn-sm" :disabled="savingUser" @click="saveUser">
                {{ savingUser ? '保存中...' : '保存' }}
              </button>
            </div>
          </div>
        </div>
      </transition>
    </teleport>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 1100px;
}

.welcome {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-6);
  padding-bottom: var(--space-5);
  border-bottom: 1px solid var(--border-subtle);
}

.welcome-title {
  font-family: var(--font-mono);
  font-size: var(--text-2xl);
  font-weight: var(--weight-bold);
  color: var(--text-primary);
  letter-spacing: -0.02em;
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.welcome-subtitle {
  margin-top: var(--space-2);
  font-size: var(--text-base);
  color: var(--text-tertiary);
}

.welcome-actions {
  display: flex;
  gap: var(--space-3);
  flex-shrink: 0;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--space-4);
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-3);
}

.quick-item {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--dur-base) var(--ease-out);
  text-align: left;
  color: inherit;
  font-family: inherit;
}

.quick-item:hover {
  background: rgba(0, 0, 0, 0.35);
  border-color: var(--border-default);
  transform: translateY(-2px);
}

.quick-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.03);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

.quick-label {
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
  color: var(--text-primary);
}

.quick-desc {
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  margin-top: 2px;
}

/* 模态框 */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  z-index: 1000;
}

.modal-dialog {
  width: 440px;
  max-width: 90vw;
  background: var(--bg-glass-strong);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  backdrop-filter: blur(20px);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--border-subtle);
}

.modal-close {
  background: transparent;
  border: none;
  color: var(--text-tertiary);
  font-size: 22px;
  cursor: pointer;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-xs);
  transition: all var(--dur-fast) var(--ease-out);
  line-height: 1;
}

.modal-close:hover {
  background: var(--accent-rose-dim);
  color: var(--accent-rose);
}

.modal-body {
  padding: var(--space-5) var(--space-6);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-6);
  border-top: 1px solid var(--border-subtle);
}

/* 模态框过渡动画 */
.modal-enter-active,
.modal-leave-active {
  transition: opacity var(--dur-base) var(--ease-out);
}

.modal-enter-active .modal-dialog,
.modal-leave-active .modal-dialog {
  transition: transform var(--dur-base) var(--ease-spring), opacity var(--dur-base) var(--ease-out);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal-dialog,
.modal-leave-to .modal-dialog {
  transform: scale(0.95) translateY(-10px);
  opacity: 0;
}
</style>
