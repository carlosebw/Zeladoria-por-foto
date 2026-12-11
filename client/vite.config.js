import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O proxy só é usado quando VITE_USE_MOCKS=false (back em http://localhost:3001).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
});
