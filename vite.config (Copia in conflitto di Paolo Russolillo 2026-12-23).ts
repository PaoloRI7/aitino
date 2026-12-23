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
          filename: `sw-v${Date.now()}.js`, // Cambia nome ad ogni build
          strategies: 'generateSW',
          workbox: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
            navigateFallback: '/index.html',
            clientsClaim: true,
            skipWaiting: true,
            cleanupOutdatedCaches: true,
            // Disabilita completamente la cache in sviluppo
            runtimeCaching: mode === 'development' ? [] : [
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'NetworkFirst', // Cambiato da CacheFirst
                options: {
                  cacheName: 'google-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 // Ridotto a 1 giorno
                  }
                }
              },
              {
                urlPattern: /\.(js|css|html)$/,
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'app-cache',
                  networkTimeoutSeconds: 1,
                  expiration: {
                    maxEntries: 20,
                    maxAgeSeconds: 60 * 60 // Ridotto a 1 ora
                  }
                }
              },
              {
                urlPattern: /\.(png|jpg|jpeg|svg|gif|webp)$/,
                handler: 'NetworkFirst', // Cambiato da CacheFirst
                options: {
                  cacheName: 'images-cache',
                  networkTimeoutSeconds: 2,
                  expiration: {
                    maxEntries: 50,
                    maxAgeSeconds: 60 * 60 * 24 // Ridotto a 1 giorno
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
          'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
          'Surrogate-Control': 'no-store'
        },
        // Disabilita completamente la cache HTTP
        hmr: {
          overlay: true
        },
        proxy: {
          '/api/voice': {
            // Target configurabile da variabile d'ambiente
            target: env.VITE_VOICE_API_URL || 'https://paolo-voice.spg0lb.easypanel.host',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/voice/, '/speak'),
            configure: (proxy, options) => {
              // Intercetta il body della richiesta per il logging
              proxy.on('proxyReq', (proxyReq, req, res) => {
                // Aggiungi l'autenticazione Basic Auth
                const username = env.VITE_VOICE_API_USERNAME;
                const password = env.VITE_VOICE_API_PASSWORD;

                if (!username || !password) {
                  console.error('[Proxy] Voice API credentials not configured. Please set VITE_VOICE_API_USERNAME and VITE_VOICE_API_PASSWORD in .env file');
                  return;
                }

                const auth = Buffer.from(`${username}:${password}`).toString('base64');
                proxyReq.setHeader('Authorization', `Basic ${auth}`);

                // Log del body della richiesta
                let body = '';
                req.on('data', (chunk) => {
                  body += chunk.toString();
                });
                req.on('end', () => {
                  console.log('[Proxy] Request body:', body.substring(0, 500)); // Prime 500 caratteri
                  if (body.length > 500) {
                    console.log('[Proxy] Body truncated, total length:', body.length);
                  }
                });

                console.log('[Proxy] Request details:', {
                  target: env.VITE_VOICE_API_URL || 'https://paolo-voice.spg0lb.easypanel.host',
                  path: proxyReq.path,
                  method: proxyReq.method,
                  contentLength: proxyReq.getHeader('content-length'),
                  username: username
                });
              });

              proxy.on('proxyRes', (proxyRes, req, res) => {
                // Log del body della risposta per errori 500
                if (proxyRes.statusCode === 500) {
                  let body = '';
                  proxyRes.on('data', (chunk) => {
                    body += chunk.toString();
                  });
                  proxyRes.on('end', () => {
                    console.error('[Proxy] Error 500 response body:', body);
                  });
                }

                console.log('[Proxy] Response details:', {
                  statusCode: proxyRes.statusCode,
                  statusMessage: proxyRes.statusMessage,
                  contentType: proxyRes.headers['content-type']
                });
              });

              proxy.on('error', (err, req, res) => {
                console.error('[Proxy] Error:', err);
              });
            }
          }
        }
      }
    };
});
