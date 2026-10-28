import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Link previews (Telegram, social sites) need the site's full address in og:image.
// Netlify sets URL during its build; elsewhere set SITE_URL.
const siteUrl = (process.env.SITE_URL ?? process.env.URL ?? 'https://botsmither.netlify.app').replace(/\/$/, '');

export default defineConfig({
  plugins: [
    react(),
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl) },
  ],
  resolve: {
    // Use the shared flow package from source so the editor and API validate flows identically
    alias: { '@hob/flow': path.resolve(__dirname, '../../packages/flow/src/index.ts') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/webhook': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
