import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { syncGameImageAssets } from './src/lib/games';

const syncGameAssetsIntegration = {
  name: 'gameloop-sync-game-assets',
  hooks: {
    'astro:config:setup': () => {
      syncGameImageAssets();
    },
    'astro:build:start': () => {
      syncGameImageAssets();
    },
  },
};

const site = process.env.SITE_URL || 'https://example.github.io';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  integrations: [react(), syncGameAssetsIntegration],
  vite: {
    plugins: [tailwindcss()],
  },
});
