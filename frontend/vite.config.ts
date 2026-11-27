import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app shows its own "new version available" prompt, so a new worker
      // must wait instead of activating (and reloading) behind the user's back.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'kanbot-icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Kanbot — sprint board with an AI teammate',
        short_name: 'Kanbot',
        description:
          'Kanbot is a personal sprint board with an AI teammate: backlog, sprints and a calm kanban board.',
        theme_color: '#4f46e5',
        background_color: '#f8fafc',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        // The board is used on desktop and tablet too, so do not lock orientation.
        orientation: 'any',
        lang: 'en',
        dir: 'ltr',
        start_url: '/projects',
        scope: '/',
        categories: ['productivity', 'business'],
        shortcuts: [
          {
            name: 'All projects',
            short_name: 'Projects',
            description: 'Open your Kanbot projects',
            url: '/projects',
          },
        ],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,gif,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // Controlled by the in-app update prompt instead.
        skipWaiting: false,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
