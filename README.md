# Astro 7.0 サンプルサイト

Astro **7.0** で構築した学習用サンプルサイトです。Rustコンパイラ、Sätteri Markdownパイプライン、
Advanced Routing (`src/fetch.ts`)、安定版Route Cachingなど、Astro 7で新しく入った機能を
実際に動かして確認できる構成になっています。

🌐 **公開サイト**: [https://yuyalush.github.io/astro7-sample-site/](https://yuyalush.github.io/astro7-sample-site/)

詳しい解説と手順は **[docs/LEARNING_GUIDE.md](./docs/LEARNING_GUIDE.md)** を参照してください。

どういった使いどころが考えられるか、どのようなサービスと組み合わせるアーキテクチャが考えられるかについては、 **[docs/REPORT.md](./docs/REPORT.md)** に考察がまとめられています。

## クイックスタート (WSL)

```sh
node -v   # v22.12.0 以上が必要 (未満なら nvm install 22)
npm install
npm run dev
```

`http://localhost:4321` を開くとサイトが表示されます(WSL2ならWindows側のブラウザからそのままアクセス可)。

## プロジェクト構成

```text
/
├── docs/
│   └── LEARNING_GUIDE.md    # Astro 7の新機能解説 + 学習ガイド
├── src/
│   ├── content.config.ts    # Content Collections定義
│   ├── content/blog/*.mdx   # ブログ記事 (Astro 7の機能解説を兼ねる)
│   ├── layouts/Layout.astro
│   ├── fetch.ts              # Advanced Routing entrypoint (Astro 7の新機能)
│   └── pages/
│       ├── index.astro
│       ├── about.astro
│       ├── blog/
│       └── admin/           # src/fetch.ts のガード機能デモ
│       └── api/tags.ts      # Route Caching APIデモ
└── astro.config.mjs
```

## 🧞 Commands

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |

## 使用しているAstro 7.0の機能

- Rust製コンパイラ / Sätteri Markdownパイプライン
- Advanced Routing (`src/fetch.ts`)
- 安定版 Route Caching (`Astro.cache` / `context.cache` / `routeRules`)
- Content Collections (`glob()` ローダー) + MDX

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
