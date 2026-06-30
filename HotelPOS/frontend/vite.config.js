import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,                               // our chosen frontend port
    proxy: { '/api': 'http://localhost:5000' }, // calls to /api go to the backend :5000
  },
})
