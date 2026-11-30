import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Using relative base './' ensures assets load properly on GitHub Pages
// regardless of your repository name, as well as locally.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
