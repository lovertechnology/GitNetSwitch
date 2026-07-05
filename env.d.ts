/// <reference types="vite/client" />
/// <reference types="electron-vite/node" />

interface Window {
  api: import('./src/types/ipc').Api
}
