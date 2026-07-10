import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' is REQUIRED — assets are served from classpath root and loaded
// via http://127.0.0.1:PORT/ inside the embedded JCEF browser, so all asset
// references must be relative.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
