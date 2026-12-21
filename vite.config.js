import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  server: { port: 5199, strictPort: true, hmr: process.env.NO_HMR ? false : undefined },
  resolve: { dedupe: ['three'] },
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js', 'three-mesh-bvh'] },
  build: {
    target: 'es2022', chunkSizeWarningLimit: 3000,
    rollupOptions: { input: resolve(import.meta.dirname, 'index.html') },
  },
});
