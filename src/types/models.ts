// 共享数据模型（与 electron/main/types.ts 保持一致）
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

export interface IpcError {
  code: string
  message: string
}

// 预设的 git 托管域名
export const KNOWN_HOSTS = ['github.com', 'gitlab.com', 'gitee.com', 'bitbucket.org'] as const
