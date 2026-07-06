# GitNetSwitch

> 一个 Electron + Vue 3 桌面应用，用于管理 git 全局代理、账户凭据与 GitHub 连通性诊断。
> 解决本地挂 VPN 后 git 无法访问、手动改代理非常不方便的痛点。

## 功能特性

- **代理标签管理** — 保存多个代理配置（公司 VPN / Clash / V2Ray），一键切换
- **一键重置代理** — 清空 git 全局 `http.proxy` / `https.proxy`
- **账户凭据管理** — 通过 Windows Credential Manager 管理 git 账户密码，与 git 命令行共享
- **GitHub 连通性诊断** — 对比直连与代理两种模式访问 github.com，定位网络问题
- **git 用户信息编辑** — 可视化修改 `user.name` / `user.email`
- **Token 类型识别** — 自动识别 OAuth Token (`gho_`) / Classic PAT (`ghp_`) / Fine-grained PAT (`github_pat_`)

## 界面预览

### 1. 仪表盘 — 状态总览

![Dashboard](intruduce/1.png)

实时展示 git 全局代理状态、`user.name` / `user.email`、代理标签数。支持一键重置代理、快速跳转诊断。

### 2. 代理标签管理 — 多代理切换

![ProxyList](intruduce/2.png)

保存多个代理配置（标签名 + 代理地址），点击即可切换激活代理，支持新增、编辑、删除。

### 3. 账户凭据管理 — Windows 凭据

![Account](intruduce/3.png)

读取 Windows 凭据管理器中 `git:https://{host}` 的凭据，自动识别 Token 类型（OAuth / Classic PAT / Fine-grained PAT），支持显示密码（10 秒后自动隐藏）。

### 4. GitHub 连通性诊断

![Diagnose](intruduce/4.png)

对比直连与代理两种模式访问 github.com，检测 push/pull 能力，定位网络问题。

## 技术栈

| 层 | 技术 |
|---|---|
| 主进程 | Electron 28 + TypeScript + Node.js |
| 构建工具 | electron-vite |
| 渲染进程 | Vue 3 + TypeScript + Pinia |
| 凭据存储 | Windows Credential Manager（通过 `keytar`） |
| 持久化 | 本地 JSON（`app.getPath('userData')/proxies.json`） |
| 打包 | electron-builder (nsis) |

## 项目结构

```
GitNetSwitch/
├── electron/                  # 主进程
│   ├── main/
│   │   ├── index.ts           # 应用入口
│   │   ├── ipc.ts             # IPC 注册中心
│   │   ├── errors.ts          # 错误体系
│   │   ├── types.ts           # 共享类型
│   │   └── services/
│   │       ├── git-service.ts          # git config 读写
│   │       ├── credential-service.ts   # keytar 封装
│   │       ├── diagnose-service.ts     # github 连通性
│   │       └── proxy-store.ts          # 代理标签持久化
│   └── preload/
│       └── index.ts           # contextBridge 白名单
├── src/                       # 渲染进程
│   ├── assets/styles/main.css # Terminal Atelier 设计系统
│   ├── components/            # UI 组件
│   ├── composables/           # useToast
│   ├── router/
│   ├── stores/                # Pinia
│   ├── types/
│   └── views/                 # Dashboard / ProxyList / Account / Diagnose
├── docs/superpowers/specs/    # 设计文档
└── electron-builder.yml
```

## 开发

### 环境要求

- Node.js 18+
- Windows 10/11（当前仅支持 Windows，因凭据管理依赖 `keytar`）
- Git for Windows

### 安装

```bash
npm install
```

> 如果 electron 二进制下载慢，已配置 `.npmrc` 使用淘宝镜像。
> 如果 keytar 编译失败，运行 `npm run rebuild`。

### 启动开发服务器

```bash
npm run dev
```

### 类型检查

```bash
npm run typecheck
```

### 打包 Windows 安装包

```bash
npm run build:win
```

打包产物在 `dist/` 目录，为 NSIS 安装程序（`.exe`）。

## 设计文档

详见 [docs/superpowers/specs/2026-07-05-gitnetswitch-design.md](docs/superpowers/specs/2026-07-05-gitnetswitch-design.md)。

## 安全说明

- 凭据保存在 **Windows 凭据管理器**（控制面板 → 用户账户 → 凭据管理器 → Windows 凭据）
- service 名为 `git:https://{host}`，与 git credential-manager 协议一致
- 保存后命令行 `git push` / `git pull` 可直接使用
- GitHub 自 2021 年 8 月起不再支持账户密码进行 git 操作，本地存储的是 OAuth Token 或 PAT，不是登录密码
- "显示密码"会在 10 秒后自动隐藏
- 渲染进程不直接执行任何命令，全部通过 IPC 白名单调用主进程

## 许可证

MIT
