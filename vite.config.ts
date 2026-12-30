import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('/node_modules/react/') ||
            norm.includes('/node_modules/react-dom/') ||
            norm.includes('/node_modules/scheduler/') ||
            norm.includes('/node_modules/lucide-react/')
          ) {
            return 'react-vendor';
          }
          if (
            norm.endsWith('/src/data/botRigbyMeta.json') ||
            norm.endsWith('/src/data/playerRigbyMeta.json') ||
            norm.endsWith('/src/data/frameMeta.json')
          ) {
            return 'rigby-meta';
          }
          return undefined;
        },
      },
    },
  },
});
