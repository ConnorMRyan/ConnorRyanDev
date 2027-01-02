import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Picks light or dark before the page is drawn, so it never flashes the wrong one.
const theme = `try{var t=localStorage.getItem('theme')}catch{}document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')`;

// The game page reads visitors' own files, so the browser is told to block every kind of upload from it.
const noUploads = {
  name: 'no-uploads',
  apply: 'build' as const,
  transformIndexHtml: (_: string, { path }: { path: string }) =>
    path === '/nigirimon/index.html'
      ? [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: "connect-src 'none'; form-action 'none'; img-src 'self' data:; frame-src 'none'; object-src 'none'" }, injectTo: 'head-prepend' as const }]
      : [],
};

// Shown in every footer, to tell which version is live. The number goes up by one each time the site is published.
const { GITHUB_RUN_NUMBER: run, GITHUB_SHA: sha } = process.env;
const version = run && sha ? `v${run} · ${sha.slice(0, 7)}` : 'dev';

// Each page is its own HTML file, so links work on any static host.
export default defineConfig({
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  plugins: [react(), { name: 'theme', transformIndexHtml: () => [{ tag: 'script', children: theme, injectTo: 'head-prepend' }] }, noUploads],
  build: {
    rollupOptions: {
      input: ['index.html', 'redistricting/index.html', 'nadir/index.html', 'coffeeshop/index.html', 'isaac-rl/index.html', 'dooom/index.html', 'kilnrun/index.html', 'nigirimon/index.html', 'blueprints/index.html', 'zetastar/index.html', 'readme/index.html', 'notes/index.html', 'resume/index.html', 'notes/compactness/index.html', 'notes/near-misses/index.html', 'notes/benchmark/index.html', 'notes/port/index.html', 'notes/game-files/index.html', 'notes/finish-line/index.html', 'notes/adam/index.html', 'notes/lost-jobs/index.html', '404.html'].map((p) =>
        resolve(import.meta.dirname, p),
      ),
    },
  },
});
