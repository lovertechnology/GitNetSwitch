// preload.ts — contextBridge 暴露 window.api
// 13 个白名单方法，渲染进程只能通过这些方法调用主进程
import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../../src/types/ipc'

const api: Api = {
  git: {
    getConfig: () => ipcRenderer.invoke('git:getConfig'),
    setProxy: (scope, url) => ipcRenderer.invoke('git:setProxy', scope, url),
    unsetProxy: (scope) => ipcRenderer.invoke('git:unsetProxy', scope),
    setUser: (name, email) => ipcRenderer.invoke('git:setUser', name, email)
  },
  cred: {
    get: (host) => ipcRenderer.invoke('cred:get', host),
    set: (host, user, pass) => ipcRenderer.invoke('cred:set', host, user, pass),
    delete: (host) => ipcRenderer.invoke('cred:delete', host),
    listHosts: () => ipcRenderer.invoke('cred:listHosts')
  },
  proxy: {
    list: () => ipcRenderer.invoke('proxy:list'),
    save: (tag) => ipcRenderer.invoke('proxy:save', tag),
    delete: (id) => ipcRenderer.invoke('proxy:delete', id),
    setActive: (id) => ipcRenderer.invoke('proxy:setActive', id),
    clearActive: () => ipcRenderer.invoke('proxy:clearActive')
  },
  diag: {
    pingGithub: (opts) => ipcRenderer.invoke('diag:pingGithub', opts)
  }
}

// 通过 contextBridge 暴露，禁用 contextIsolation 后无法访问
contextBridge.exposeInMainWorld('api', api)
