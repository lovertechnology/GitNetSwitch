// useToast composable — 全局 Toast 通知
import { ref, readonly } from 'vue'
import type { IpcError } from '@/types/models'

export type ToastKind = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
  duration: number
}

const toasts = ref<ToastItem[]>([])
let seq = 0

function push(kind: ToastKind, message: string, duration = 3500): void {
  const id = ++seq
  toasts.value.push({ id, kind, message, duration })
  if (duration > 0) {
    setTimeout(() => dismiss(id), duration)
  }
}

function dismiss(id: number): void {
  const idx = toasts.value.findIndex((t) => t.id === id)
  if (idx >= 0) toasts.value.splice(idx, 1)
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    dismiss,
    success: (msg: string) => push('success', msg),
    error: (msg: string) => push('error', msg, 5000),
    warning: (msg: string) => push('warning', msg, 4500),
    info: (msg: string) => push('info', msg),
    // 从 IPC 错误对象提取消息
    fromError: (err: unknown, fallback = '操作失败') => {
      const e = err as IpcError | Error | string
      const message =
        typeof e === 'string'
          ? e
          : 'code' in e
            ? e.message
            : 'message' in e
              ? e.message
              : fallback
      push('error', message)
    }
  }
}
