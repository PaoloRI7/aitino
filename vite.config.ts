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
                // Prima prova con le variabili di ambiente, poi fallback hardcoded per test
                const username = env.VITE_VOICE_API_USERNAME || 'paolo';
                const password = env.VITE_VOICE_API_PASSWORD || 'paolo123';
                const auth = Buffer.from(`${username}:${password}`).toString('base64');
                proxyReq.setHeader('Authorization', `Basic ${auth}`);
                
                console.log('[Proxy] Using auth for voice API:', {
                  username: username,
                  hasPassword: !!password,
                  usingFallback: !env.VITE_VOICE_API_USERNAME || !env.VITE_VOICE_API_PASSWORD
                });
              });
            }
          }
        }
      }
    };
});
