import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/admin/',
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // Listen on 0.0.0.0 for multi-laptop LAN access
    port: 5175,
    strictPort: true,
  },
})
