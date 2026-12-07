/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// `npm run dev` käynnistää vain frontendin. Koko pino (myös /api) paikallisesti: `vercel dev`.
// Vaihtoehtoisesti API_PROXY_TARGET=https://<oma-projekti>.vercel.app npm run dev
const apiTarget = process.env.API_PROXY_TARGET;

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0') },
  // MapLibre on yksinään noin 1,1 Mt; se ladataan omana palanaan vasta karttanäkymässä.
  build: { chunkSizeWarningLimit: 1200 },
  test: { include: ['**/*.test.ts'], exclude: ['node_modules/**', 'dist/**'] },
  plugins: [
    react(),
    {
      // Pelkkä `vite` ei aja Vercelin funktioita. Ilman tätä Vite tarjoilisi
      // api/week.ts-tiedoston lähdekoodina ja kaatuisi parse-virheeseen.
      name: 'api-dev-guard',
      apply: 'serve',
      configureServer(server) {
        if (apiTarget) return;
        server.middlewares.use('/api', (_req, res) => {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Backend ei ole käynnissä. Käynnistä koko pino komennolla vercel dev.' }));
        });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'FishingSpot',
        short_name: 'FishingSpot',
        description: 'Sää, purenta-arvio ja syvyyskartat kalastajalle',
        lang: 'fi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0F1113',
        theme_color: '#0F1113',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Viimeisin sää ja perustelut näkyvät myös ilman verkkoa (ETV-03)
            urlPattern: ({ url }) => url.pathname.startsWith('/api/week') || url.pathname.startsWith('/api/day'),
            handler: 'NetworkFirst',
            options: { cacheName: 'api', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 } },
          },
        ],
      },
    }),
  ],
  server: apiTarget ? { proxy: { '/api': { target: apiTarget, changeOrigin: true } } } : undefined,
});
