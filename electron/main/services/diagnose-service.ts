// diagnoseService.ts — github 连通性诊断
// 用 Node https 模块 HEAD github.com，超时 5 秒
// useProxy=true 时通过 HttpsProxyAgent 走代理
import https from 'node:https'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { InvalidProxyError } from '../errors'
import type { DiagnoseOptions, DiagnoseResult } from '../types'

const TIMEOUT_MS = 5000
const PROXY_URL_RE = /^https?:\/\/[^\s]+:\d+$/

export const diagnoseService = {
  async pingGithub(opts: DiagnoseOptions): Promise<DiagnoseResult> {
    const { useProxy, proxyUrl } = opts

    // 校验代理 URL
    if (useProxy) {
      if (!proxyUrl) throw new InvalidProxyError('(missing)')
      if (!PROXY_URL_RE.test(proxyUrl)) throw new InvalidProxyError(proxyUrl)
    }

    const agent = useProxy ? new HttpsProxyAgent(proxyUrl!) : undefined
    const start = Date.now()

    return new Promise<DiagnoseResult>((resolve) => {
      const req = https.request(
        {
          hostname: 'github.com',
          port: 443,
          path: '/',
          method: 'HEAD',
          agent,
          timeout: TIMEOUT_MS
        },
        (res) => {
          const latencyMs = Date.now() - start
          // 2xx / 3xx 视为可达
          const ok = res.statusCode !== undefined && res.statusCode < 400
          res.destroy()
          resolve({ ok, latencyMs })
        }
      )

      req.on('error', (err) => {
        const latencyMs = Date.now() - start
        const e = err as NodeJS.ErrnoException
        resolve({ ok: false, latencyMs, error: e.code || e.message })
      })

      req.on('timeout', () => {
        const latencyMs = Date.now() - start
        req.destroy()
        resolve({ ok: false, latencyMs, error: 'timeout' })
      })

      req.end()
    })
  }
}
