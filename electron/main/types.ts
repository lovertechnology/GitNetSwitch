// 共享类型定义（主/渲染进程共用）
// 与 src/types/models.ts 保持一致，主进程独立引用避免循环

export type ProxyProtocol = 'http' | 'https'

export interface ProxyTag {
  id: string
  name: string
  url: string
  protocol: ProxyProtocol
  createdAt: number
}

export interface GitGlobalConfig {
  userName: string | null
  userEmail: string | null
  httpProxy: string | null
  httpsProxy: string | null
}

export type ProxyScope = 'http' | 'https' | 'both'

export interface DiagnoseOptions {
  useProxy: boolean
  proxyUrl?: string
}

export interface DiagnoseResult {
  ok: boolean
  latencyMs: number
  error?: string
}

export interface StoredCredential {
  host: string
  username: string | null
}
