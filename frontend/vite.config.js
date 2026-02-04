import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  server: {
    port: 5173,
    proxy: {
      // Proxies all /api calls to the backend during development
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      }
    }
  }
})