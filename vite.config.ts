import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    define: {
      // Polyfill ONLY specific process.env variables needed for the app
      // Do NOT polyfill the entire process.env object as it causes issues on Vercel
      'process.env.API_KEY': JSON.stringify(env.API_KEY),
    },
  };
});