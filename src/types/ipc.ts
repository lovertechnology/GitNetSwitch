// window.api 类型声明
import type {
  ProxyScope,
  ProxyTag,
  DiagnoseOptions,
  DiagnoseResult,
  GitGlobalConfig,
  StoredCredential
} from './models'

export interface Api {
  git: {
    getConfig: () => Promise<GitGlobalConfig>
    setProxy: (scope: ProxyScope, url: string) => Promise<void>
    unsetProxy: (scope: ProxyScope) => Promise<void>
    setUser: (name: string, email: string) => Promise<void>
  }
  cred: {
    get: (host: string) => Promise<{ username: string; password: string } | null>
    set: (host: string, user: string, pass: string) => Promise<void>
    delete: (host: string) => Promise<void>
    listHosts: () => Promise<StoredCredential[]>
  }
  proxy: {
    list: () => Promise<ProxyTag[]>
    save: (tag: Omit<ProxyTag, 'id' | 'createdAt'> & { id?: string }) => Promise<ProxyTag>
    delete: (id: string) => Promise<void>
    setActive: (id: string) => Promise<void>
    clearActive: () => Promise<void>
  }
  diag: {
    pingGithub: (opts: DiagnoseOptions) => Promise<DiagnoseResult>
  }
}
