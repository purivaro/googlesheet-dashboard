import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    proxy: {
      // Proxy Apps Script requests to bypass CORS in dev
      '/api/sheet': {
        target: 'https://script.google.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/sheet/, '/macros/s'),
        secure: true,
      },
      // Proxy Google Sheets CSV requests to bypass CORS in dev
      '/api/gsheet': {
        target: 'https://docs.google.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gsheet/, '/spreadsheets'),
        secure: true,
      },
    },
  },
});

