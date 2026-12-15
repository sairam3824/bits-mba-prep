import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // VITE_DATA_MODE=api during development: the backend runs on :8000 (./run.sh dev)
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
});
