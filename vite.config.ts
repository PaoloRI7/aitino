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
                // Usa solo le variabili di ambiente
                const username = env.VITE_VOICE_API_USERNAME;
                const password = env.VITE_VOICE_API_PASSWORD;
                const auth = Buffer.from(`${username}:${password}`).toString('base64');
                proxyReq.setHeader('Authorization', `Basic ${auth}`);
                
                if (!username || !password) {
                  console.error('[Proxy] Voice API credentials not configured. Please set VITE_VOICE_API_USERNAME and VITE_VOICE_API_PASSWORD in .env file');
                  return;
                }
                
                console.log('[Proxy] Using auth for voice API:', {
                  username: username,
                  hasPassword: !!password
                });
              });
            }
          }
        }
      }
    };
});
