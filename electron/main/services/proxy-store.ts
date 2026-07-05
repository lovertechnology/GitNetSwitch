// proxyStore.ts — 代理标签 JSON 持久化
// 存储路径: app.getPath('userData')/proxies.json
// 原子写入: 先写 .tmp 再 rename
// 损坏恢复: JSON.parse 失败时备份并重置
import { app } from 'electron'
import { readFileSync, writeFileSync, renameSync, existsSync, copyFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { InvalidProxyError, ProxyStoreError } from '../errors'
import type { ProxyTag } from '../types'

const PROXY_URL_RE = /^https?:\/\/[^\s]+:\d+$/

interface StoreShape {
  activeId: string | null
  tags: ProxyTag[]
}

function storePath(): string {
  return join(app.getPath('userData'), 'proxies.json')
}

function tmpPath(): string {
  return `${storePath()}.tmp`
}

function emptyStore(): StoreShape {
  return { activeId: null, tags: [] }
}

function load(): StoreShape {
  const path = storePath()
  if (!existsSync(path)) return emptyStore()
  try {
    const raw = readFileSync(path, 'utf-8')
    const data = JSON.parse(raw) as StoreShape
    if (!Array.isArray(data.tags)) throw new Error('tags 字段缺失')
    if (data.activeId !== null && typeof data.activeId !== 'string') {
      throw new Error('activeId 字段类型错误')
    }
    return data
  } catch (err) {
    // 备份损坏的文件，重置为空
    const ts = Date.now()
    const backup = `${path}.corrupt-${ts}`
    try {
      copyFileSync(path, backup)
    } catch {
      // 备份失败也继续重置
    }
    const fresh = emptyStore()
    save(fresh)
    throw new ProxyStoreError('配置文件已损坏并重置', err)
  }
}

function save(data: StoreShape): void {
  const tmp = tmpPath()
  const path = storePath()
  // 确保目录存在
  const dir = dirname(path)
  if (!existsSync(dir)) {
    // 极端情况：userData 目录尚未创建（不应发生，但兜底）
    throw new ProxyStoreError('userData 目录不存在')
  }
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmp, path)
}

export const proxyStore = {
  listProxies(): ProxyTag[] {
    return load().tags
  },

  saveProxy(tag: Omit<ProxyTag, 'id' | 'createdAt'> & { id?: string }): ProxyTag {
    // 校验 URL
    if (!PROXY_URL_RE.test(tag.url)) throw new InvalidProxyError(tag.url)

    const data = load()
    if (tag.id) {
      // 编辑现有
      const idx = data.tags.findIndex((t) => t.id === tag.id)
      if (idx === -1) throw new ProxyStoreError(`标签 ${tag.id} 不存在`)
      data.tags[idx] = { ...data.tags[idx], ...tag, id: tag.id }
      save(data)
      return data.tags[idx]
    } else {
      // 新建
      const newTag: ProxyTag = {
        id: randomUUID(),
        name: tag.name,
        url: tag.url,
        protocol: tag.protocol,
        createdAt: Date.now()
      }
      data.tags.push(newTag)
      save(data)
      return newTag
    }
  },

  deleteProxy(id: string): void {
    const data = load()
    const before = data.tags.length
    data.tags = data.tags.filter((t) => t.id !== id)
    if (data.tags.length === before) return // 不存在则忽略
    if (data.activeId === id) data.activeId = null
    save(data)
  },

  getActive(): ProxyTag | null {
    const data = load()
    if (!data.activeId) return null
    return data.tags.find((t) => t.id === data.activeId) ?? null
  },

  setActive(id: string): void {
    const data = load()
    if (!data.tags.some((t) => t.id === id)) {
      throw new InvalidProxyError(`标签 id 不存在: ${id}`)
    }
    data.activeId = id
    save(data)
  },

  clearActive(): void {
    const data = load()
    data.activeId = null
    save(data)
  }
}
