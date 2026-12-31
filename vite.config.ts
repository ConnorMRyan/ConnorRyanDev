import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Each page is its own HTML file, so links work on any static host.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: ['index.html', 'coffeeshop/index.html', 'redistricting/index.html', 'nigirimon/index.html'].map((p) =>
        resolve(import.meta.dirname, p),
      ),
    },
  },
});
