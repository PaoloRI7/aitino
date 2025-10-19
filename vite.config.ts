import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      plugins: [
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'auto',
          filename: 'sw-v2.js',
          strategies: 'generateSW',
          workbox: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
            navigateFallback: '/index.html',
            clientsClaim: true,
            skipWaiting: true,
            cleanupOutdatedCaches: true,
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'google-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
                  }
                }
              },
              {
                urlPattern: /\.(js|css|html)$/,
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'app-cache',
                  networkTimeoutSeconds: 3,
                  expiration: {
                    maxEntries: 50,
                    maxAgeSeconds: 60 * 60 * 24 // 1 day
                  }
                }
              },
              {
                urlPattern: /\.(png|jpg|jpeg|svg|gif|webp)$/,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'images-cache',
                  expiration: {
                    maxEntries: 100,
                    maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
                  }
                }
              }
            ]
          },
          includeAssets: ['favicon.png', 'media/*.png', 'media/*.svg'],
          manifest: {
            name: 'AiTino - Assistente Magico per lo Studio',
            short_name: 'AiTino',
            description: 'Un assistente magico che trasforma i tuoi appunti in strumenti di studio interattivi con quiz, flashcard e riassunti.',
            theme_color: '#14b8a6',
            background_color: '#ffffff',
            display: 'standalone',
            scope: '/',
            start_url: '/',
            icons: [
              {
                src: '/media/pwa_icon_192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any'
              },
              {
                src: '/media/pwa_icon_192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'maskable'
              },
              {
                src: '/media/pwa_icon_512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any'
              },
              {
                src: '/media/pwa_icon_512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable'
              }
            ]
          }
        })
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      // Assicurati che le immagini vengano copiate correttamente
      assetsInclude: ['**/*.png', '**/*.jpg', '**/*.jpeg', '**/*.svg'],
      build: {
        rollupOptions: {
          output: {
            // Aggiungi hash ai file per forzare l'aggiornamento
            entryFileNames: 'assets/[name]-[hash].js',
            chunkFileNames: 'assets/[name]-[hash].js',
            assetFileNames: 'assets/[name]-[hash].[ext]'
          }
        },
        // Forza la rigenerazione dei file ad ogni build
        sourcemap: false
      },
      server: {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        },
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
