import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { AstroPWAIntegration } from '@vite-pwa/astro';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';

const hasSentryUpload = Boolean(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT);

export default defineConfig({
  site: 'https://oriz.in',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  integrations: [
    react(),
    sitemap({
      filter: page => !page.includes('/open-graph/') && !page.includes('/offline/'),
    }),
    AstroPWAIntegration({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Oriz',
        short_name: 'Oriz',
        description: 'Free tools, guides, data and card comparisons for India.',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,woff2,svg}', 'index.html', '404.html', 'offline/index.html'],
        globIgnores: ['pagefind/**', 'open-graph/**', 'data/**/*.json'],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'oriz-pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 200 },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/pagefind/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'oriz-search',
              expiration: { maxEntries: 100 },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.json'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'oriz-data',
              expiration: { maxEntries: 100 },
            },
          },
        ],
      },
      experimental: {
        directoryAndTrailingSlashHandler: true,
      },
    }),
  ],
  vite: {
    build: {
      sourcemap: hasSentryUpload ? 'hidden' : false,
    },
    plugins: [
      tailwindcss(),
      ...(hasSentryUpload
        ? [
            sentryVitePlugin({
              org: process.env.SENTRY_ORG,
              project: process.env.SENTRY_PROJECT,
              authToken: process.env.SENTRY_AUTH_TOKEN,
              sourcemaps: {
                filesToDeleteAfterUpload: ['./dist/**/*.map'],
              },
            }),
          ]
        : []),
    ],
  },
});
