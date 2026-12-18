import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 产物要能落在 GitHub Pages 的项目子路径（/shuke-lab-flux/）下，也可能被本地直接打开，
  // 绝对 base 会让子路径部署时资源全 404，故用相对路径
  base: './',
  // 组件统一使用 script setup，生产环境移除未使用的 Options API 运行时代码。
  plugins: [vue({ features: { optionsAPI: false } })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
})
