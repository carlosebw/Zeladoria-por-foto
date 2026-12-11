import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
// `npm run dev`: http, como antes.
// `npm run dev:celular`: https com certificado local, para o celular liberar câmera, GPS, microfone e copiar.
//   No celular, abra o endereço "Network" e aceite o aviso de certificado uma vez.
// O proxy só é usado quando VITE_USE_MOCKS=false (back em http://localhost:3001).
// xfwd: manda o X-Forwarded-For, para o back enxergar o IP de cada celular no limite de envios e de login.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'celular' ? [basicSsl()] : [])],
  server: {
    // Túnel do Cloudflare (cloudflared tunnel --url http://localhost:5173): libera os endereços *.trycloudflare.com.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': { target: 'http://localhost:3001', xfwd: true },
      '/uploads': 'http://localhost:3001',
    },
  },
}));
