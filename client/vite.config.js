import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.BUILDERAI_DEV_SERVER || 'http://127.0.0.1:8080';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/preview': { target, changeOrigin: true },
      '/p': { target, changeOrigin: true },
    },
  },
});
