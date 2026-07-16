// @ts-check
import { defineConfig } from 'astro/config';

import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages のデプロイ先 URL と base パス
  site: 'https://yuyalush.github.io',
  base: '/astro7-sample-site',

  output: 'static',

  integrations: [mdx()],

  // 注: @astrojs/node アダプター、Route Caching (cache/routeRules)、
  // Advanced Routing (src/fetch.ts) は SSR 環境向けの Astro 7.0 機能です。
  // GitHub Pages は静的ホスティングのため、これらの機能はローカル SSR 実行時のみ動作します。
  // SSR 実行例: npm install @astrojs/node && astro dev (node アダプター付き)
});