import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuration Vite du dashboard.
export default defineConfig({
  plugins: [react()],

  server: {
    port: 5173,
    proxy: {
      // Conserve le préfixe /api pour le back-end.
      '/api': {
        target: 'https://localhost:3000',
        changeOrigin: true
      }
    }
  }
});