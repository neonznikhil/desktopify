import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Builds glass-entry.jsx into renderer/glass-bundle.js (IIFE, exposes window.LwGlass).
export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': '"production"',
    process: { env: { NODE_ENV: '"production"' } },
  },
  build: {
    outDir: path.resolve(__dirname, '../renderer'),
    emptyOutDir: false,
    lib: {
      entry: path.resolve(__dirname, 'glass-entry.jsx'),
      formats: ['iife'],
      name: 'LwGlassLib',
      fileName: () => 'glass-bundle.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
