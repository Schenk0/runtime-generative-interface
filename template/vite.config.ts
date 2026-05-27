import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss(), react()],
  root: '.',
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Proxy /api to the mock backend running on the same WebContainer.
      '/api': 'http://localhost:4000',
    },
  },
});
