// 主进程自定义错误体系
// 所有服务层抛出的错误都继承 AppError，IPC 序列化时只暴露 code + message

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public cause?: unknown
  ) {
    super(message)
    this.name = this.constructor.name
  }

  // IPC 安全序列化：不带堆栈，避免泄露主进程路径
  toJSON(): { code: string; message: string } {
    return { code: this.code, message: this.message }
  }
}

export class GitNotFoundError extends AppError {
  constructor() {
    super('GIT_NOT_FOUND', '未检测到 git 可执行文件，请安装 Git for Windows')
  }
}

export class GitCommandError extends AppError {
  constructor(public exitCode: number, stderr: string) {
    super('GIT_CMD_FAILED', stderr.trim() || `git 命令失败 (exit ${exitCode})`)
  }
}

export class InvalidProxyError extends AppError {
  constructor(url: string) {
    super('INVALID_PROXY', `代理 URL 格式错误: ${url}`)
  }
}

export class CredentialError extends AppError {
  constructor(cause: unknown, host?: string) {
    super('CRED_ERROR', `凭据管理器访问失败${host ? ` (${host})` : ''}`, cause)
  }
}

export class ProxyStoreError extends AppError {
  constructor(message: string, cause?: unknown) {
    super('PROXY_STORE_ERROR', message, cause)
  }
}

// IPC 错误序列化辅助：任意错误转为可传输对象
export function serializeError(err: unknown): { code: string; message: string } {
  if (err instanceof AppError) return err.toJSON()
  if (err instanceof Error) return { code: 'UNKNOWN', message: err.message }
  return { code: 'UNKNOWN', message: String(err) }
}
