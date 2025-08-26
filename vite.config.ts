import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      server: {
        proxy: {
          '/api/voice': {
            target: 'https://paolo-voice.spg0lb.easypanel.host',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/voice/, '/speak'),
            configure: (proxy, options) => {
              proxy.on('proxyReq', (proxyReq, req, res) => {
                // Aggiungi l'autenticazione Basic Auth
                const auth = Buffer.from(`${env.VITE_VOICE_API_USERNAME}:${env.VITE_VOICE_API_PASSWORD}`).toString('base64');
                proxyReq.setHeader('Authorization', `Basic ${auth}`);
              });
            }
          }
        }
      }
    };
});
