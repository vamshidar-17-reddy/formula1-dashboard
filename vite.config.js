import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const pagesBase = process.env.GITHUB_ACTIONS === 'true' && repo ? `/${repo}/` : '/';

export default defineConfig({
  // GitHub Pages serves under /<repo>/; local preview serves from /
  base: pagesBase,
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', assetsDir: 'assets', chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5173 },
});
