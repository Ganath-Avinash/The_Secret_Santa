import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // infra/ has its own package and tests (cd infra && npm test); .worktrees/ holds other branches' copies.
  test: { exclude: ['**/node_modules/**', 'infra/**', '.worktrees/**'] },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } },
});
