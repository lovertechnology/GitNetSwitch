// ipc.ts — IPC 注册中心
// 12 个 handle，纯转发到 service
// 错误统一序列化为 { code, message }
import { ipcMain } from 'electron'
import { gitService } from './services/git-service'
import { credentialService } from './services/credential-service'
import { diagnoseService } from './services/diagnose-service'
import { proxyStore } from './services/proxy-store'
import { serializeError } from './errors'
import type { ProxyScope, DiagnoseOptions } from './types'

// 包装 handler：捕获异常并序列化
function handle<T>(
  channel: string,
  fn: (...args: any[]) => Promise<T> | T
): void {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      return await fn(...args)
    } catch (err) {
      // 抛出序列化后的错误对象，IPC 会自动 reject
      throw serializeError(err)
    }
  })
}

export function registerIpc(): void {
  // git 配置
  handle('git:getConfig', () => gitService.getGlobalConfig())
  handle('git:setProxy', (scope: ProxyScope, url: string) =>
    gitService.setProxy(scope, url)
  )
  handle('git:unsetProxy', (scope: ProxyScope) => gitService.unsetProxy(scope))
  handle('git:setUser', (name: string, email: string) =>
    gitService.setUser(name, email)
  )

  // 凭据
  handle('cred:get', (host: string) => credentialService.getAccount(host))
  handle('cred:set', (host: string, user: string, pass: string) =>
    credentialService.setAccount(host, user, pass)
  )
  handle('cred:delete', (host: string) => credentialService.deleteAccount(host))
  handle('cred:listHosts', () => credentialService.listHosts())

  // 代理标签
  handle('proxy:list', () => proxyStore.listProxies())
  handle('proxy:save', (tag: any) => proxyStore.saveProxy(tag))
  handle('proxy:delete', (id: string) => proxyStore.deleteProxy(id))
  handle('proxy:setActive', (id: string) => proxyStore.setActive(id))
  handle('proxy:clearActive', () => proxyStore.clearActive())

  // 诊断
  handle('diag:pingGithub', (opts: DiagnoseOptions) =>
    diagnoseService.pingGithub(opts)
  )
}
