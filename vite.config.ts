import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import seoPlugin from './scripts/vite-seo-plugin';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), seoPlugin()],
  resolve: {
    alias: {
      '~alias~': path.resolve(__dirname, './src'),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Silence Dart Sass legacy JS API deprecation warning
        // Vite handles this through configuration instead of environment variables
        silenceDeprecations: ['legacy-js-api'],
      },
      sass: {
        // Silence Dart Sass legacy JS API deprecation warning
        // Vite handles this through configuration instead of environment variables
        silenceDeprecations: ['legacy-js-api'],
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
    copyPublicDir: true,
  },
  publicDir: 'public',
  server: {
    port: 3000,
    open: true,
  },
});
