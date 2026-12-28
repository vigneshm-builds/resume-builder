import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { threeGlobal } from './tools/three-global.ts';

export default defineConfig({
  base: './',
  plugins: [
    threeGlobal(),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // Fonts must be cached too, or PDFs could not be made offline
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,mjs,css,html,woff2,svg,png,webp,webmanifest}', 'portfolio/{fonts,imported}/LICENSES.txt'],
        globIgnores: [
          'portfolio/imported/**/*.{css,html}',
          'portfolio/previews/{vcard,simplefolio,devportfolio}.webp', 'assets/imported-*.js',
        ],
        navigateFallbackDenylist: [/\/portfolio\/(fonts|imported)\/LICENSES\.txt$/],
        maximumFileSizeToCacheInBytes: 4_000_000,
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/portfolio\/(imported\/|previews\/(?:vcard|simplefolio|devportfolio)\.webp$)|\/assets\/imported-[\w-]+\.js$/.test(url.pathname),
          handler: 'NetworkFirst',
          options: { cacheName: 'portfolio-imports' },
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
