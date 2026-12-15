import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.data/**',
        '**/tmp/**',
        '**/backend/**',
        '**/*.local',
      ],
    },
    proxy: {
      '/api/routes/nearby-stations': { target: 'http://127.0.0.1:8000', changeOrigin: true },
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          // The browser talks to Vite on its own origin. The local coordinator
          // still authenticates every request with its bearer token.
          proxy.on('proxyReq', (request) => request.removeHeader('origin'));
        },
      },
    },
    watch: {
      ignored: [
        '**/mobile/**',
        '**/backend/**',
        '**/docs/**',
        '**/scripts/**',
        '**/artifacts/**',
        '**/tests/**',
        '**/.data/**',
        '**/tmp/**',
        '**/*.md',
      ],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/roadRoutes.ts')) return 'road-geometries';
          if (id.includes('/node_modules/leaflet/')) return 'map-leaflet';
        },
      },
    },
  },
});
