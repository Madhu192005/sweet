import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const serverDir = fileURLToPath(new URL('../server', import.meta.url))
  const { PORT = '3000' } = loadEnv(mode, serverDir, 'PORT')
  return {
    plugins: [react()],
    server: { proxy: { '/api': 'http://127.0.0.1:' + PORT } },
  }
})
