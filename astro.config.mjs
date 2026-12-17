// @ts-check
import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'

// 纯静态站：构建产物是 dist/ 下的 HTML + 带 hash 的 _astro/ 资源，直接交给 Nginx。
// 不开 SSR、不装 adapter —— 公开站没有需要服务端渲染的内容，静态文件也最好缓存与回滚。
export default defineConfig({
  output: 'static',
  // /about → dist/about/index.html。Nginx 用 try_files $uri $uri/ =404 即可命中，不必改写规则。
  build: { format: 'directory' },
  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/api/public/v1/site': 'http://127.0.0.1:8080',
        '^/api/v1/integration/authorizer-access-token$': 'http://127.0.0.1:8080',
      },
    },
  },
})
