// credentialService.ts — Windows 凭据管理
// 通过 keytar 读写 git 账户密码，与 git credential-manager 协议一致
// service 名为 git:https://{host}，git 命令行也能读到
import keytar from 'keytar'
import { CredentialError } from '../errors'
import type { StoredCredential } from '../types'

const SERVICE_PREFIX = 'git:https://'

// 预设的常见 git 托管域名
const KNOWN_HOSTS = ['github.com', 'gitlab.com', 'gitee.com', 'bitbucket.org']

function serviceFor(host: string): string {
  return `${SERVICE_PREFIX}${host}`
}

function wrapCredError(err: unknown, host?: string): never {
  // 提取 keytar 真实错误信息，方便调试
  const cause = err instanceof Error ? err.message : String(err)
  throw new CredentialError(cause, host)
}

// Windows Credential Manager 存储的密码可能是 UTF-16 LE 编码（每个字符间含 \x00）
// keytar 7.x 在 Windows 上返回的字符串可能保留这种编码，需要清理
function decodePassword(raw: string): string {
  if (!raw) return raw
  // 检测 UTF-16 LE 模式：第 2 个字符是 \x00
  if (raw.length >= 2 && raw.charCodeAt(1) === 0) {
    // raw 是 UTF-16 LE 字节序列被当作 Latin-1 读入的字符串
    // 按 binary 写入 buffer，再以 utf16le 解码
    return Buffer.from(raw, 'binary').toString('utf16le')
  }
  return raw
}

// 识别 GitHub token 类型，用于 UI 展示
export function detectTokenType(password: string): { kind: 'oauth' | 'classic-pat' | 'fine-pat' | 'unknown'; label: string } {
  if (password.startsWith('gho_')) return { kind: 'oauth', label: 'OAuth Token' }
  if (password.startsWith('ghp_')) return { kind: 'classic-pat', label: 'Classic PAT' }
  if (password.startsWith('github_pat_')) return { kind: 'fine-pat', label: 'Fine-grained PAT' }
  return { kind: 'unknown', label: '密码/Token' }
}

export const credentialService = {
  // 读取某 host 的凭据
  // 使用 findCredentials 拿到该 service 下所有凭据，取第一条
  async getAccount(host: string): Promise<{ username: string; password: string } | null> {
    try {
      const creds = await keytar.findCredentials(serviceFor(host))
      if (creds.length === 0) return null
      return {
        username: creds[0].account,
        password: decodePassword(creds[0].password)
      }
    } catch (err) {
      wrapCredError(err, host)
    }
  },

  // 保存凭据
  async setAccount(host: string, username: string, password: string): Promise<void> {
    try {
      await keytar.setPassword(serviceFor(host), username, password)
    } catch (err) {
      wrapCredError(err, host)
    }
  },

  // 删除凭据
  // findCredentials 拿到所有 account，逐一删除
  async deleteAccount(host: string): Promise<void> {
    try {
      const service = serviceFor(host)
      const creds = await keytar.findCredentials(service)
      if (creds.length === 0) return
      for (const cred of creds) {
        await keytar.deletePassword(service, cred.account)
      }
    } catch (err) {
      wrapCredError(err, host)
    }
  },

  // 列出已存凭据的 host（仅遍历预设域名）
  async listHosts(): Promise<StoredCredential[]> {
    const results: StoredCredential[] = []
    for (const host of KNOWN_HOSTS) {
      try {
        const creds = await keytar.findCredentials(serviceFor(host))
        if (creds.length > 0) {
          results.push({ host, username: creds[0].account })
        }
      } catch {
        // 单个 host 失败不影响整体
      }
    }
    return results
  }
}
