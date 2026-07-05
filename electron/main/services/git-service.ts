// gitService.ts — 封装 git config 命令
// 通过 execFile 调用 git，不使用 shell 拼接，避免命令注入
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { GitCommandError, GitNotFoundError, InvalidProxyError } from '../errors'
import type { GitGlobalConfig, ProxyScope } from '../types'

const execFileAsync = promisify(execFile)

// 代理 URL 校验：必须 http(s)://host:port
const PROXY_URL_RE = /^https?:\/\/[^\s]+:\d+$/

function wrapGitError(err: unknown): never {
  const e = err as NodeJS.ErrnoException & { stderr?: string; code?: number }
  // ENOENT 表示 git 可执行文件不存在
  if (e.code === 'ENOENT') throw new GitNotFoundError()
  // git 命令退出码非 0
  const exitCode = typeof e.code === 'number' ? e.code : 1
  throw new GitCommandError(exitCode, e.stderr || e.message)
}

// 执行 git config --global 命令
async function gitConfig(args: string[]): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', ['config', '--global', ...args], {
      encoding: 'utf-8',
      timeout: 5000
    })
    return stdout.trim()
  } catch (err) {
    wrapGitError(err)
  }
}

// 执行 git config --global 写入（无返回值）
async function gitConfigSet(key: string, value: string): Promise<void> {
  try {
    await execFileAsync('git', ['config', '--global', key, value], {
      encoding: 'utf-8',
      timeout: 5000
    })
  } catch (err) {
    wrapGitError(err)
  }
}

// 执行 git config --global --unset
async function gitConfigUnset(key: string): Promise<void> {
  try {
    await execFileAsync('git', ['config', '--global', '--unset', key], {
      encoding: 'utf-8',
      timeout: 5000
    })
  } catch (err) {
    // --unset 在 key 不存在时退出码 5，视为成功
    const e = err as { code?: number }
    if (e.code === 5) return
    wrapGitError(err)
  }
}

function validateProxyUrl(url: string): void {
  if (!PROXY_URL_RE.test(url)) throw new InvalidProxyError(url)
}

export const gitService = {
  // 读取全局 git 配置
  async getGlobalConfig(): Promise<GitGlobalConfig> {
    const [userName, userEmail, httpProxy, httpsProxy] = await Promise.all([
      gitConfig(['--get', 'user.name']).catch(() => null),
      gitConfig(['--get', 'user.email']).catch(() => null),
      gitConfig(['--get', 'http.proxy']).catch(() => null),
      gitConfig(['--get', 'https.proxy']).catch(() => null)
    ])
    return { userName, userEmail, httpProxy, httpsProxy }
  },

  // 设置代理（写入 gitconfig）
  async setProxy(scope: ProxyScope, url: string): Promise<void> {
    validateProxyUrl(url)
    if (scope === 'http' || scope === 'both') await gitConfigSet('http.proxy', url)
    if (scope === 'https' || scope === 'both') await gitConfigSet('https.proxy', url)
  },

  // 重置代理（从 gitconfig 删除）
  async unsetProxy(scope: ProxyScope): Promise<void> {
    if (scope === 'http' || scope === 'both') await gitConfigUnset('http.proxy')
    if (scope === 'https' || scope === 'both') await gitConfigUnset('https.proxy')
  },

  // 设置 git 用户信息
  async setUser(name: string, email: string): Promise<void> {
    await gitConfigSet('user.name', name)
    await gitConfigSet('user.email', email)
  }
}
