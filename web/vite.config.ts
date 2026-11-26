import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { workshopsPlugin } from './vite-plugin-workshops';

export default defineConfig({
  plugins: [vue(), workshopsPlugin()],
  server: {
    port: 5003,
    strictPort: true,
  },
});
