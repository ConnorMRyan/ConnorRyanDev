import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Each page is its own HTML file, so links work on any static host.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: ['index.html', 'redistricting/index.html', 'nadir/index.html', 'coffeeshop/index.html', 'dooom/index.html', 'nigirimon/index.html', '404.html'].map((p) =>
        resolve(import.meta.dirname, p),
      ),
    },
  },
});
