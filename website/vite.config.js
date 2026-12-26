import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import shop from './shop.config.js';

const server = `http://localhost:${process.env.API_PORT || shop.apiPort}`;
// A short mark that changes when any picture changes: core/pictures.js puts it behind the name of every picture.
const pictures = new URL('./client/public/', import.meta.url), mark = createHash('sha1');
for (const name of readdirSync(pictures, { recursive: true }).map(f => f.replaceAll('\\', '/')).sort()) if (/\.(webp|jpg|png|glb)$/.test(name)) mark.update(name).update(readFileSync(new URL(name, pictures)));

export default defineConfig({
  root: 'client',
  define: { __PICTURES__: JSON.stringify(mark.digest('hex').slice(0, 8)) },
  plugins: [react()],
  build: {
    outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 800,
    // React changes rarely, so browsers can keep it when the shop itself is updated.
    rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom'] } } },
  },
  server: { port: shop.webPort, strictPort: true, fs: { allow: ['..'] }, proxy: { '/api': server, '/uploads': server } },
});
