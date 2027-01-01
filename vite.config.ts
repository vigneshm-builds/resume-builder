import { defineConfig } from 'vite';
import { offlineShell } from './tools/offline.ts';
import { previews } from './tools/previews.ts';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { portfolioLibrary } from './tools/portfolio-library.ts';
import { threeGlobal } from './tools/three-global.ts';

const offline = offlineShell();

export default defineConfig({
  base: './',
  plugins: [
    offline.plugin,
    previews(),
    portfolioLibrary(),
    threeGlobal(),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      injectManifest: {
        globIgnores: ['share.png'],
        globPatterns: ['**/*.{js,mjs,css,html,woff2,svg,png,webp,webmanifest,txt}', 'fonts/*.widths.json'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        manifestTransforms: [async files => ({
          manifest: files.map(file => ({ ...file, shell: offline.shell(file.url), bytes: file.size })),
        })],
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
