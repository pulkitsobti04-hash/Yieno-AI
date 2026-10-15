import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    // `npm run studio` serves the API (dry run) on 4173; forward /api there
    proxy: { '/api': { target: 'http://127.0.0.1:4173', changeOrigin: true } },
    watch: {
      usePolling: true,
      interval: 100,
    },
  },
  plugins: [react()],
  appType: 'spa',
  optimizeDeps: {
    entries: ['index.html'],
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: 'index.html',
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'framer': ['framer-motion'],
          'lottie': ['lottie-web'],
        },
      },
    },
  },
})

