import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { macosHeicFallbackPlugin } from './vite-heic-plugin.js';

const isTauriDev = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.TAURI_ENV_PLATFORM
);

export default defineConfig({
  plugins: [react(), macosHeicFallbackPlugin()],
  clearScreen: false,
  optimizeDeps: {
    exclude: ['heic-to', 'heic-to/csp'],
  },
  server: {
    port: 5173,
    strictPort: isTauriDev,
    open: !isTauriDev,
  },
});
