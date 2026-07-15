// @ts-check
import { defineConfig, memoryCache } from 'astro/config';

import mdx from '@astrojs/mdx';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  integrations: [mdx()],

  adapter: node({
    mode: 'standalone'
  }),

  // Astro 7.0: 安定版のルートキャッシュ機能。
  // ここではプラットフォーム非依存のインメモリプロバイダーを使用する。
  // (本番でNetlify/Vercel/CloudflareにデプロイするならCDNプロバイダーに差し替え可能)
  cache: {
    provider: memoryCache(),
  },

  // オンデマンドレンダリングされるルートに対するキャッシュ既定値を宣言的に設定できる。
  // /api/tags は src/pages/api/tags.ts (prerender = false) で cache.set() を呼び出して上書きする。
  routeRules: {
    '/api/tags': { maxAge: 60, swr: 30 },
  },
});