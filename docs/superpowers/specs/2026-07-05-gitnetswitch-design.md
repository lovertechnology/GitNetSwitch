# GitNetSwitch 设计文档

- **创建日期**：2026-07-05
- **状态**：已批准，待实现
- **作者**：brainstorming 协作产出

---

## 1. 背景与目标

### 1.1 痛点

本地挂 VPN 时，git 命令经常因代理配置问题无法访问远程仓库（github.com）。每次都需要手动执行 `git config --global http.proxy xxx` 修改代理，VPN 关闭后又需要 `git config --global --unset http.proxy` 重置，非常繁琐。

### 1.2 目标

构建一个基于 Electron 的桌面应用，提供：

1. **重置 git 代理**：一键清除全局 http/https 代理
2. **设置 git 账户**：管理 user.name / user.email
3. **查看 git 账户密码**：从 Windows 凭据管理器读取/写入 git 凭据
4. **显示当前 git 代理**：实时显示 gitconfig 中的代理状态
5. **多代理标签切换**：保存多个代理（如「公司 VPN」「Clash」「直连」），一键切换
6. **github 连通性诊断**：一键检测 github.com 是否可达（直连 + 代理两种模式）

### 1.3 非目标（YAGNI）

- 不支持单仓库作用域（仅全局 `--global`）
- 不支持 SOCKS5 代理（仅 HTTP/HTTPS）
- 不支持 macOS / Linux（仅 Windows）
- 不做 push/fetch 真实测试（仅 HEAD 请求连通性检测）
- 不做账号多用户切换管理（仅凭据 CRUD）

---

## 2. 架构总览

### 2.1 技术栈

| 层 | 选型 | 用途 |
|---|---|---|
| 主进程 | Electron 28+ (Node.js) | 调用 git CLI、Windows 凭据管理器、网络诊断 |
| 构建工具 | electron-vite | 主/预加载/渲染三端统一构建，HMR |
| 渲染进程 | Vue 3 + TypeScript | SFC 单文件组件 |
| 状态管理 | Pinia | 代理列表、当前 git 配置、账户信息 |
| 持久化 | 本地 JSON | 代理标签列表 |
| 凭据存储 | Windows Credential Manager（通过 `keytar`） | git 账户密码 |
| 打包 | electron-builder (nsis) | 仅 Windows 安装包 |

### 2.2 进程边界

```
┌─────────────────────────────────────────┐
│  渲染进程 (Vue 3)                        │
│  ┌─────────────┐  ┌──────────────────┐  │
│  │ Dashboard   │  │ ProxyList        │  │
│  │ (状态总览)   │  │ (代理标签管理)    │  │
│  └─────────────┘  └──────────────────┘  │
│  ┌─────────────┐  ┌──────────────────┐  │
│  │ Account     │  │ Diagnose         │  │
│  │ (账户密码)   │  │ (连通性诊断)      │  │
│  └─────────────┘  └──────────────────┘  │
└───────────────┬─────────────────────────┘
                │  contextBridge (preload.ts)
                │  window.api.*  只暴露白名单方法
┌───────────────┴─────────────────────────┐
│  主进程 (Electron Main)                  │
│  ┌────────────────────────────────────┐ │
│  │ ipcMain.handle                     │ │
│  │  ├─ git:getConfig / git:setProxy   │ │
│  │  ├─ cred:get / cred:set / cred:del │ │
│  │  ├─ diag:pingGithub                │ │
│  │  └─ proxy:list / proxy:save        │ │
│  └────────────────────────────────────┘ │
│  ┌────────────┐ ┌──────────┐ ┌────────┐ │
│  │ gitService │ │ credSvc  │ │ diagSvc│ │
│  │(exec git)  │ │(keytar)  │ │(https) │ │
│  └────────────┘ └──────────┘ └────────┘ │
└─────────────────────────────────────────┘
```

### 2.3 安全要点

- 渲染进程**不直接** `exec` 任何命令，全部走 IPC 白名单
- `nodeIntegration: false`，`contextIsolation: true`
- `keytar` 仅在主进程加载，密码不经过渲染进程内存日志
- IPC 序列化错误时只暴露 `{ code, message }`，不带堆栈

---

## 3. 核心模块

### 3.1 主进程服务

#### `gitService.ts` — Git 配置读写

封装 `git config` 命令，读写全局代理与用户信息。

| 方法 | 入参 | 返回 | 副作用 |
|---|---|---|---|
| `getGlobalConfig()` | — | `{ userName, userEmail, httpProxy, httpsProxy }` | 无 |
| `setProxy(type, url)` | `type: 'http'\|'https'\|'both'`, `url: string\|null` | `void` | 写入 `~/.gitconfig` |
| `unsetProxy(type)` | 同上 | `void` | 从 gitconfig 删除代理 |
| `setUser(name, email)` | `{ name, email }` | `void` | 写入 user.name / user.email |

**实现要点**：
- 通过 `child_process.execFile('git', ['config', '--global', ...])` 调用，**不**用 shell 拼接字符串，避免注入
- 代理 URL 写入前校验格式：`^https?://[^\s]+:\d+$`
- `unsetProxy` 用 `git config --global --unset http.proxy`

#### `credentialService.ts` — Windows 凭据管理

通过 `keytar` 读写 git 账户密码，与 `git credential-manager` 协议一致。

| 方法 | 入参 | 返回 |
|---|---|---|
| `getAccount(host)` | `host: string` | `{ username, password }\|null` |
| `setAccount(host, username, password)` | — | `void` |
| `deleteAccount(host)` | — | `void` |
| `listHosts()` | — | `string[]`（已存凭据的 host 列表） |

**实现要点**：
- `keytar` 的 service 名固定为 `git:https://{host}`（与 git credential-manager 一致），git 命令行也能读到
- `listHosts` 遍历常见 git 托管域名（github.com / gitlab.com / gitee.com / bitbucket.org）逐一探测，不暴露系统全部凭据
- 密码仅在主进程内存中流转，不通过 IPC 返回明文时记录日志

#### `diagnoseService.ts` — 连通性诊断

仅检测 github.com 是否可达，配合当前代理设置。

| 方法 | 入参 | 返回 |
|---|---|---|
| `pingGithub(opts)` | `{ useProxy: boolean, proxyUrl?: string }` | `{ ok: boolean, latencyMs: number, error?: string }` |

**实现要点**：
- 用 Node `https` 模块 HEAD `https://github.com`，超时 5 秒
- `useProxy=true` 时必须传 `proxyUrl`，用 `HttpsProxyAgent` 走代理发请求，验证代理本身可用
- `useProxy=false` 时直连（忽略 `proxyUrl`），对比两种情况，给用户判断"是 github 挂了还是代理挂了"
- `useProxy=true` 但 `proxyUrl` 缺失 → 抛 `InvalidProxyError`
- 不做真实 push/fetch

#### `proxyStore.ts` — 代理标签持久化

管理多个代理标签的本地 JSON 存储。

| 方法 | 入参 | 返回 |
|---|---|---|
| `listProxies()` | — | `ProxyTag[]` |
| `saveProxy(tag)` | `ProxyTag` | `void` |
| `deleteProxy(id)` | `string` | `void` |
| `getActive()` | — | `ProxyTag\|null` |
| `setActive(id)` | `string` | `void` |

```typescript
interface ProxyTag {
  id: string;          // uuid
  name: string;        // 用户起的名字，如 "公司 VPN"、"Clash"
  url: string;         // http://127.0.0.1:7890
  protocol: 'http' | 'https';
  createdAt: number;
}
```

存储路径：`app.getPath('userData')/proxies.json`，原子写入（先写 .tmp 再 rename）。

`proxies.json` 文件结构：
```json
{
  "activeId": "uuid-of-currently-enabled-tag | null",
  "tags": [ { "id": "...", "name": "...", "url": "...", "protocol": "http", "createdAt": 1700000000000 } ]
}
```

- `activeId` 是单独字段，不在 `ProxyTag` 内
- `setActive(id)` 仅更新 `activeId` 字段；若传入的 id 不存在于 tags 中 → 抛 `InvalidProxyError`
- 重置代理时 `activeId` 置 null
- `getActive()` 返回 `tags.find(t => t.id === activeId)` 或 null

### 3.2 渲染进程视图

#### Dashboard（仪表盘 / 首页）

启动后默认页。一次性展示：
- 当前 git 全局 `user.name` / `user.email`
- 当前 `http.proxy` / `https.proxy`（高亮"已设置"/"未设置"）
- 当前活跃代理标签（匹配到 `ProxyTag` 则显示名字，否则显示"自定义代理"）
- 三个快捷按钮：[一键重置代理] [切换代理] [诊断 github]

#### ProxyList（代理标签管理）

- 顶部"新建代理"表单：name + url + protocol → 保存
- 列表：每行显示标签名、URL、[启用] [编辑] [删除]
- 点 [启用] → 调用 `gitService.setProxy('both', url)`，同时更新 `proxies.json` 的 activeId
- "一键重置代理"按钮 → `gitService.unsetProxy('both')`，清空 `activeId`

#### Account（账户管理）

- host 下拉：github.com / gitlab.com / gitee.com / bitbucket.org / 自定义
- 表单：username + password → 保存到 Windows Credential Manager
- 已存账户列表（仅显示 host + username，**不显示密码**），每行有 [显示密码]（点击后主进程返回明文，10 秒后自动隐藏）[删除]
- 说明文字：与 git credential-manager 共享存储，git 命令行也能读到

#### Diagnose（诊断面板）

- 两个按钮：[直连测试] [代理测试]
- 结果区显示：
  ```
  直连 github.com:  ✓ 235ms
  代理测试 (Clash):  ✗ 超时 (5s)
  ```
- 历史记录保留本次会话最近 5 次，便于对比

---

## 4. 数据流

### 4.1 启动初始化

```
App.vue onMounted
   ├─→ api.git.getGlobalConfig()  → gitService.getGlobalConfig()
   │     ← { userName, userEmail, httpProxy, httpsProxy }
   ├─→ api.proxy.list()  → proxyStore.listProxies()
   │     ← ProxyTag[]
   └─→ 写入 Pinia: dashboardStore
        ├─ currentConfig
        ├─ proxyTags
        └─ activeTag = proxyTags.find(t => t.url === currentConfig.httpProxy)
```

**首次启动特殊处理**：`proxies.json` 不存在 → 返回空数组，不报错。Dashboard 显示"暂无代理标签，去添加"。

### 4.2 启用代理标签（核心场景）

```
ProxyList.vue 点击 [启用]
   ├─→ api.git.setProxy('both', tag.url)
   │     └─ gitService.setProxy()
   │          ├─ 校验 URL 格式
   │          ├─ execFile('git', ['config','--global','http.proxy', url])
   │          └─ execFile('git', ['config','--global','https.proxy', url])
   ├─→ api.proxy.setActive(tag.id)
   │     └─ proxyStore.setActive(id)  → 原子写入 proxies.json
   └─→ Pinia mutation
        ├─ dashboardStore.currentConfig.httpProxy = tag.url
        ├─ dashboardStore.activeTag = tag
        └─ UI 高亮当前启用标签
```

**失败回滚**：若 `setProxy` 抛错（如 git 未安装），不更新 `activeId`，UI 弹错误 toast，标签保持原状态。

### 4.3 保存账户密码

```
Account.vue 提交表单
   ├─→ api.cred.set(host, username, password)
   │     └─ credentialService.setAccount()
   │          └─ keytar.setPassword('git:https://'+host, username, password)
   └─→ api.cred.listHosts()  → 刷新列表
         ← [{ host, username }]
```

**安全约束**：
- password 字段在渲染进程内存中只存在到 IPC 调用发起后立即 `= null`
- IPC 通道不记录 password 日志
- "显示密码"按钮：单独的 `cred:get(host)` 返回明文，前端 10 秒后自动清空显示变量

### 4.4 诊断 github 连通性

```
Diagnose.vue 点击 [代理测试]
   ├─→ 先调 api.git.getGlobalConfig()  → 拿当前代理
   └─→ api.diag.pingGithub({ useProxy: true, proxyUrl })
         └─ diagnoseService.pingGithub()
              ├─ const agent = useProxy ? new HttpsProxyAgent(proxyUrl) : undefined
              ├─ https.request({ host:'github.com', method:'HEAD', agent, timeout:5000 })
              ├─ 计时: Date.now() 差值
              └─ Promise.race([请求, 超时])
         ← { ok, latencyMs, error? }
   
   UI: 推入 history 数组（最多 5 条），渲染结果卡片
```

### 4.5 IPC 通道完整白名单

```typescript
// preload.ts contextBridge
window.api = {
  git: {
    getConfig: () => ipcRenderer.invoke('git:getConfig'),
    setProxy: (type, url) => ipcRenderer.invoke('git:setProxy', type, url),
    unsetProxy: (type) => ipcRenderer.invoke('git:unsetProxy', type),
    setUser: (name, email) => ipcRenderer.invoke('git:setUser', name, email),
  },
  cred: {
    get: (host) => ipcRenderer.invoke('cred:get', host),
    set: (host, user, pass) => ipcRenderer.invoke('cred:set', host, user, pass),
    delete: (host) => ipcRenderer.invoke('cred:delete', host),
    listHosts: () => ipcRenderer.invoke('cred:listHosts'),
  },
  proxy: {
    list: () => ipcRenderer.invoke('proxy:list'),
    save: (tag) => ipcRenderer.invoke('proxy:save', tag),
    delete: (id) => ipcRenderer.invoke('proxy:delete', id),
    setActive: (id) => ipcRenderer.invoke('proxy:setActive', id),
  },
  diag: {
    pingGithub: (opts) => ipcRenderer.invoke('diag:pingGithub', opts),
  },
}
```

共 **12 个**只读 invoke 方法，无 `on` 监听（主进程不主动推送，UI 主动拉取）。

---

## 5. 错误处理

### 5.1 错误分类与处理矩阵

| 错误类型 | 触发场景 | 主进程行为 | 渲染进程 UI |
|---|---|---|---|
| **Git 未安装** | `execFile('git')` 抛 ENOENT | 抛 `GitNotFoundError` | Dashboard 顶部红色横幅：「未检测到 git，请安装 Git for Windows」+ [下载链接] |
| **Git 命令失败** | `git config` 返回非 0 | 抛 `GitCommandError(code, stderr)` | Toast 红色提示 stderr 内容，操作回滚 |
| **代理 URL 格式错误** | `setProxy` 入参不匹配正则 | 抛 `InvalidProxyError` | 表单字段下方红色错误，不发 IPC |
| **凭据不存在** | `keytar.getPassword` 返回 null | 返回 `null`（非异常） | 列表显示"暂无账户" |
| **凭据读写失败** | keytar 调用抛错（罕见） | 抛 `CredentialError(cause)` | Toast 提示「凭据管理器访问失败」 |
| **诊断超时** | `https.request` 5s 未响应 | resolve `{ ok:false, error:'timeout' }` | 显示 ✗ 超时（5s） |
| **诊断网络错误** | ECONNREFUSED / ECONNRESET | resolve `{ ok:false, error: code }` | 显示 ✗ + 错误码 |
| **proxies.json 损坏** | JSON.parse 抛错 | 备份为 `proxies.json.corrupt-{ts}`，重置为 `[]` | 静默恢复 + Toast 警告「配置已重置」 |
| **IPC 未知错误** | 任意未捕获异常 | ipcMain.handle 自动 reject | 全局 error handler → 红色 Toast |

### 5.2 自定义错误类型

```typescript
// main/errors.ts
class AppError extends Error {
  constructor(public code: string, message: string, public cause?: unknown) {
    super(message);
    this.name = this.constructor.name;
  }
}
class GitNotFoundError extends AppError { constructor() { super('GIT_NOT_FOUND', '未检测到 git 可执行文件'); } }
class GitCommandError extends AppError { constructor(code: number, stderr: string) { super('GIT_CMD_FAILED', stderr, { code }); } }
class InvalidProxyError extends AppError { constructor(url: string) { super('INVALID_PROXY', `代理 URL 格式错误: ${url}`); } }
class CredentialError extends AppError { constructor(cause: unknown) { super('CRED_ERROR', '凭据管理器访问失败', cause); } }
```

IPC 序列化时只暴露 `{ code, message }`，不带堆栈，避免渲染进程泄露主进程路径。

### 5.3 关键操作的事务性

**启用代理**必须是原子的：
```
setProxy('http', url)  ──┐
setProxy('https', url) ──┤  三个全成功才 commit
setActive(id)          ──┘
```
任一步骤失败 → 回滚已执行步骤：
- 若 `https.proxy` 写入失败 → `git config --global --unset http.proxy`
- 回滚本身失败 → Toast 红色「代理设置可能不一致，建议重置」，引导用户点[一键重置]

---

## 6. 测试策略

### 6.1 单元测试（Vitest）

| 模块 | 测试要点 | mock |
|---|---|---|
| `gitService` | URL 校验、命令构造、stderr 解析 | `execFile` mock |
| `credentialService` | CRUD、host 不存在返回 null | `keytar` mock |
| `diagnoseService` | 超时、连接拒绝、成功路径 | `https.request` mock |
| `proxyStore` | JSON 读写、原子写入、损坏恢复 | `fs` mock + tmpdir |

目标覆盖率：主进程服务层 **≥ 80%**。

### 6.2 集成测试（Vitest + 真实 git）

- 在 `os.tmpdir()` 创建临时 git 仓库，设 `HOME` 环境变量指向临时目录
- 真实跑 `git config --global`，验证 `~/.gitconfig` 文件内容
- 验证 `setProxy` 后 `git config --global --get http.proxy` 返回正确值

### 6.3 渲染进程组件测试（@vue/test-utils）

- `ProxyList.vue`：新建/编辑/删除/启用标签的交互
- `Account.vue`：表单校验、10 秒自动隐藏密码
- `Diagnose.vue`：历史记录保留 5 条、结果渲染

mock `window.api` 为 spy 对象，断言 IPC 调用参数。

### 6.4 手动验收清单

打包后人工跑一遍：
1. 卸载 git → 启动应用 → 看到红色横幅
2. 安装 git → 重启应用 → 横幅消失，Dashboard 正常显示
3. 新建 3 个代理标签 → 启用第 2 个 → 验证 `git config --global --get http.proxy`
4. 重置代理 → 验证 gitconfig 无代理
5. 保存 github 账户 → 命令行 `git push` 能直接用（验证凭据共享）
6. 关闭 VPN → 代理测试 ✗ → 直连测试 ✓（或反之）
7. 重启应用 → 代理标签、活跃标签、账户列表都保留

---

## 7. 项目结构

```
j:\AIMagic\GitNetSwitch\
├── package.json
├── electron.vite.config.ts
├── electron-builder.yml
├── tsconfig.json / tsconfig.node.json / tsconfig.web.json
├── .gitignore / .editorconfig
├── docs/superpowers/specs/2026-07-05-gitnetswitch-design.md
│
├── electron/
│   ├── main/
│   │   ├── index.ts          # 应用入口，BrowserWindow 创建
│   │   ├── ipc.ts            # ipcMain.handle 注册中心
│   │   ├── errors.ts         # AppError 体系
│   │   └── services/
│   │       ├── git-service.ts
│   │       ├── credential-service.ts
│   │       ├── diagnose-service.ts
│   │       └── proxy-store.ts
│   └── preload/
│       └── index.ts          # contextBridge，window.api 白名单
│
├── src/
│   ├── main.ts               # createApp + Pinia
│   ├── App.vue               # 布局壳 + 路由视图
│   ├── router/index.ts
│   ├── stores/
│   │   ├── dashboard.ts
│   │   ├── proxy.ts
│   │   └── account.ts
│   ├── views/
│   │   ├── Dashboard.vue
│   │   ├── ProxyList.vue
│   │   ├── Account.vue
│   │   └── Diagnose.vue
│   ├── components/
│   │   ├── AppSidebar.vue
│   │   ├── AppHeader.vue
│   │   ├── StatusCard.vue
│   │   ├── ProxyTagItem.vue
│   │   ├── ProxyForm.vue
│   │   ├── AccountRow.vue
│   │   ├── DiagnoseResult.vue
│   │   └── ui/               # 通用 UI 原子组件（frontend-design 阶段填充）
│   ├── composables/
│   │   ├── useGitConfig.ts
│   │   └── useToast.ts
│   ├── types/
│   │   ├── ipc.ts
│   │   └── models.ts
│   └── assets/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── components/
│
└── resources/
    └── icon.ico
```

---

## 8. 依赖清单

```jsonc
{
  "dependencies": {
    "electron": "^28.0.0",
    "vue": "^3.4.0",
    "vue-router": "^4.2.0",
    "pinia": "^2.1.0",
    "keytar": "^7.9.0",
    "https-proxy-agent": "^7.0.0"
  },
  "devDependencies": {
    "electron-vite": "^2.0.0",
    "electron-builder": "^24.6.0",
    "vite": "^5.0.0",
    "typescript": "^5.3.0",
    "vitest": "^1.0.0",
    "@vue/test-utils": "^2.4.0",
    "@types/node": "^20.0.0"
  }
}
```

`keytar` 是原生模块，需要在 `electron-rebuild` 后才能在 Electron 中使用，`electron-vite` 已内置处理。

---

## 9. 实现顺序

1. **脚手架**：`npm create @quick-start/electron` 选 vue-ts 模板 → 删示例代码
2. **主进程 services**（可独立测试，先写测试再写实现）
3. **IPC + preload**：暴露 window.api
4. **渲染进程 stores**：Pinia + 类型
5. **4 个 view 骨架**：先功能可用，UI 极简
6. **手动验收**：跑通 7 步验收清单
7. **frontend-design 阶段**：替换 ui/ 下原子组件 + 视觉风格
8. **打包**：electron-builder 生成 .exe
