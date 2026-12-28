import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Relative base so the build works from a domain root or a sub-path alike.
// Every page in projects/ is built alongside the home page.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: ['index.html', ...readdirSync('projects').filter((f) => f.endsWith('.html')).map((f) => `projects/${f}`)],
    },
  },
});
