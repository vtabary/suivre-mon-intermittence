import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

// The API reads the same variable, so changing the port keeps both sides in sync.
const apiPort = process.env['PORT'] ?? '3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    // Resolve workspace packages to their sources instead of their build output.
    conditions: ['@smi/source', ...defaultClientConditions],
  },
  server: {
    // Local access only by default, like the API.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // The API compares the address of the page with the one it is called on, which must be kept.
    proxy: { '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
});
