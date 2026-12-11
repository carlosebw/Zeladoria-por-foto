import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O proxy só é usado quando VITE_USE_MOCKS=false (back em http://localhost:3001).
// xfwd: manda o X-Forwarded-For, para o back enxergar o IP de cada celular no limite de envios e de login.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3001', xfwd: true },
      '/uploads': 'http://localhost:3001',
    },
  },
});
