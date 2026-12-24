import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const pagesBase = process.env.GITHUB_ACTIONS === 'true' && repo ? `/${repo}/` : '/';

// Cache-bust bundled data after a redeploy so returning browsers never keep a
// stale snapshot referencing image files removed in the new release.
let buildId = process.env.F1_BUILD_ID || process.env.GITHUB_RUN_ID;
if (!buildId) {
  try {
    buildId = JSON.parse(fs.readFileSync(path.resolve('public/data/meta.json'), 'utf8')).generatedAt;
  } catch { /* fallback below */ }
}
buildId ||= String(Date.now());

export default defineConfig({
  // GitHub Pages serves under /<repo>/; local preview serves from /
  base: pagesBase,
  define: { __F1_BUILD_ID__: JSON.stringify(buildId) },
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', assetsDir: 'assets', chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5173 },
});
