import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  // NO_WATCH: test tools serve files without watching them. Passing watch: null to createServer() does not work, Vite drops null values when merging.
  server: { port: 5199, strictPort: true, hmr: process.env.NO_HMR ? false : undefined, watch: process.env.NO_WATCH ? null : { ignored: ['**/shots/**', '**/dist/**'] } },
  resolve: { dedupe: ['three'] },
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js', 'three-mesh-bvh'] },
  build: {
    target: 'es2022', chunkSizeWarningLimit: 3000,
    rollupOptions: { input: resolve(import.meta.dirname, 'index.html') },
  },
});
