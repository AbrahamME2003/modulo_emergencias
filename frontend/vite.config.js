import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El backend permite (CORS) el origen http://localhost:5173, por eso fijamos ese puerto.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
