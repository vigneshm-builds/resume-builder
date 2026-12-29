import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { portfolioLibrary } from './tools/portfolio-library.ts';
import { threeGlobal } from './tools/three-global.ts';

export default defineConfig({
  base: './',
  plugins: [
    portfolioLibrary(),
    threeGlobal(),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // Fonts must be cached too, or PDFs could not be made offline
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,mjs,css,html,woff2,svg,png,webp,webmanifest}', 'portfolio/fonts/LICENSES.txt'],
        globIgnores: ['portfolio/imported/**', 'assets/imported-*.js'],
        navigateFallbackDenylist: [/\/portfolio\/(?:licences\.html|fonts\/LICENSES\.txt)$/],
        maximumFileSizeToCacheInBytes: 4_000_000,
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/portfolio\/imported\/|\/assets\/imported-[\w-]+\.js$/.test(url.pathname),
          handler: 'NetworkFirst',
          // These files are static. Font loading and ZIP export can send different Origin headers.
          options: { cacheName: 'portfolio-imports', matchOptions: { ignoreVary: true } },
        }],
      },
      manifest: {
        name: 'Resume Builder',
        short_name: 'Resume',
        description: 'Answer simple questions and get a one-page resume. Free, and everything stays on your device.',
        theme_color: '#e3e6e8',
        background_color: '#e3e6e8',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
