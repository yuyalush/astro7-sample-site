# Astro 7.0 学習ガイド

このドキュメントは、`astro7-sample-site` リポジトリを題材に、Astro 7.0で新しく入った機能を
実際に手を動かしながら学ぶためのガイドです。すべての手順はWSL (Windows Subsystem for Linux)
上での実行を前提にしています。

## 目次

1. [事前準備 (WSL / Node.js)](#1-事前準備-wsl--nodejs)
2. [プロジェクトのセットアップ](#2-プロジェクトのセットアップ)
3. [サイト構成](#3-サイト構成)
4. [Astro 7.0の新機能と実装箇所](#4-astro-70の新機能と実装箇所)
   - [4.1 Rustコンパイラ / Sätteri Markdownパイプライン](#41-rustコンパイラ--sätteri-markdownパイプライン)
   - [4.2 Advanced Routing (`src/fetch.ts`)](#42-advanced-routing-srcfetchts)
   - [4.3 安定版 Route Caching](#43-安定版-route-caching)
   - [4.4 Content Collections + MDX](#44-content-collections--mdx)
5. [動作確認コマンド集](#5-動作確認コマンド集)
6. [ハマりどころ (Tips & Troubleshooting)](#6-ハマりどころ-tips--troubleshooting)
7. [参考リンク](#7-参考リンク)

---

## 1. 事前準備 (WSL / Node.js)

Astro 7.0は **Node.js 22.12以上** を要求します。WSLに古いNodeが入っている場合は `nvm` で導入します。

```bash
node -v   # v22.12.0 未満なら以下の手順でアップグレード

curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

nvm install 22
nvm alias default 22
node -v   # v22.x であることを確認
```

GitHub連携には `gh` CLI (`gh auth status` で認証確認) を使用しています。

## 2. プロジェクトのセットアップ

```bash
git clone https://github.com/<your-account>/astro7-sample-site.git
cd astro7-sample-site
npm install
npm run dev        # http://localhost:4321 (WSL2ならWindows側からもそのままアクセス可)
```

ビルドして本番相当の動作を確認する場合:

```bash
npm run build
node ./dist/server/entry.mjs   # @astrojs/node (standalone) サーバーが起動
```

## 3. サイト構成

```
src/
├── content.config.ts      # Content Collections定義 (blogコレクション)
├── content/blog/*.mdx     # ブログ記事 (Astro 7 の各機能を解説するMDX)
├── layouts/Layout.astro   # 共通レイアウト
├── fetch.ts               # ★ Advanced Routing entrypoint (7.0の新機能)
└── pages/
    ├── index.astro        # トップページ
    ├── about.astro
    ├── blog/index.astro   # 記事一覧
    ├── blog/[...slug].astro # 記事詳細
    ├── admin/index.astro  # src/fetch.ts のクッキーガードのデモ
    └── api/tags.ts        # ★ Route Caching APIのデモ用エンドポイント
```

## 4. Astro 7.0の新機能と実装箇所

### 4.1 Rustコンパイラ / Sätteri Markdownパイプライン

Astro 7.0では `.astro` テンプレートのコンパイラがGoからRust実装に置き換わり、
不正なHTML(閉じタグ漏れなど)がビルドエラーとして検出されるようになりました。
また Markdown/MDX の処理系も remark/rehype から Rust製の **Sätteri** に変わっています。

- 本サイトではこの恩恵をそのまま受けています。`src/content/blog/*.mdx` の記事は
  すべてSätteriパイプラインでレンダリングされます。
- 試しに `.astro` ファイルのタグを意図的に閉じ忘れて `npm run build` すると、
  ビルド時にエラーとして検出されることを確認できます(Astro 6以前では黙って通っていた挙動)。

### 4.2 Advanced Routing (`src/fetch.ts`)

`src/fetch.ts` はAstroが自動的に読み込む予約ファイルで、リクエストパイプライン全体を
自分のコードで組み替えられます。本サイトでは `astro/fetch` の `astro()` ヘルパーを使い、
既定のパイプラインを維持したまま前後にロジックを追加しています。

```ts
// src/fetch.ts (抜粋)
const response = await astro(state);
response.headers.set('X-Powered-By', 'Astro-7-Sample');
```

実装しているデモ:

- `/admin` 配下へのアクセスをクッキー (`admin_session`) の有無でガードし、無ければ `/` へ302リダイレクト
- 全レスポンスに `X-Powered-By: Astro-7-Sample` ヘッダーを付与

確認方法は [5. 動作確認コマンド集](#5-動作確認コマンド集) を参照してください。

`fetchFile` オプション (`astro.config.mjs`) を使うと、このファイルの場所を変更したり、
機能自体を無効化 (`fetchFile: null`) することもできます。

### 4.3 安定版 Route Caching

Astro 7.0でRoute Cachingが安定版になりました。オンデマンドレンダリング
(`export const prerender = false`)されたルートに対して、プラットフォーム非依存の
キャッシュAPIが使えます。

`astro.config.mjs`:

```js
cache: { provider: memoryCache() },     // インメモリのキャッシュプロバイダー
routeRules: {
  '/api/tags': { maxAge: 60, swr: 30 }, // ルート単位の既定キャッシュ設定
},
```

`src/pages/api/tags.ts`:

```ts
export function GET(context) {
  if (context.cache.enabled) {
    context.cache.set({ maxAge: 60, swr: 30, tags: ['tags'] });
  }
  return Response.json({ /* ... */ });
}
```

**重要:** `context.cache.enabled` は開発モード (`astro dev`) では常に `false` です。
実際にキャッシュが効くのは `npm run build` 後、`node ./dist/server/entry.mjs` で
本番相当のサーバーを動かした時だけです。本サイトでも `npm run dev` では
レスポンスの `cached` フィールドが `false` になり、ビルド後のサーバーでは
2回目以降のリクエストで `x-astro-cache: HIT` ヘッダーが返ることを確認しています。

本番でNetlify/Vercel/Cloudflareにデプロイする場合は、`memoryCache()` の代わりに
各アダプターが提供する `cacheNetlify()` / `cacheVercel()` / `cacheCloudflare()` を
使うと、サーバーを経由せずCDNから直接キャッシュを返せます。

### 4.4 Content Collections + MDX

`src/content.config.ts` で `glob()` ローダーを使い、`src/content/blog/*.mdx` を
`blog` コレクションとして型安全に読み込んでいます。これはAstro 5以降からの機能ですが、
中身のMarkdown/MDXレンダリングは前述の通りAstro 7で新しくなったSätteriパイプラインが担っています。

## 5. 動作確認コマンド集

開発サーバー起動後 (別ターミナルで実行):

```bash
npm run dev

# 別ターミナルで:
curl -I http://localhost:4321/                       # X-Powered-By ヘッダー確認
curl -i http://localhost:4321/admin                   # クッキー無し → 302 /
curl -I --cookie "admin_session=1" http://localhost:4321/admin  # 200 + x-admin-guard: passed
curl -s http://localhost:4321/api/tags                # cached: false (devモードのため)
```

本番相当でキャッシュ動作を見る場合:

```bash
npm run build
node ./dist/server/entry.mjs &

curl -s -i http://localhost:4321/api/tags | grep -i x-astro-cache   # 1回目: MISS
curl -s -i http://localhost:4321/api/tags | grep -i x-astro-cache   # 2回目: HIT

# tags でキャッシュを無効化(Originヘッダー必須。CSRF対策のため)
curl -s -X POST -H "Origin: http://localhost:4321" http://localhost:4321/api/tags
```

## 6. ハマりどころ (Tips & Troubleshooting)

- **Node.jsバージョンエラー**: `npm create astro@latest` が
  `Node.js vXX.X.X is out-of-date and unsupported!` で失敗する場合、
  `nvm install 22 && nvm alias default 22` でNode 22系に切り替えてください。
- **相対importのネスト数**: `src/pages/blog/index.astro` から
  `src/layouts/Layout.astro` を読み込む場合は `../../layouts/Layout.astro`
  (2階層上) が正しいパスです。`src/pages/about.astro` のようにpages直下のファイルとは
  ネスト数が異なる点に注意してください。
- **改行コード**: Windows側のエディタでファイルを編集するとCRLFになりがちです。
  Rust製コンパイラ/Rolldownはこれ自体を問題としませんが、`.gitattributes` などで
  LF統一しておくと余計なdiffを避けられます。
- **POSTがブロックされる**: `/api/tags` へのPOSTはAstroの既定のCSRF対策(Origin/Refererチェック)
  により、単純な `curl -X POST` だけでは `403 Forbidden` になります。
  `-H "Origin: http://localhost:4321"` を付与してください。
- **`context.cache.enabled` が false のまま**: `astro dev` では意図的にキャッシュが無効化されています。
  `npm run build` してビルド済みサーバーで動作確認してください。

## 7. 参考リンク

- [Astro 7.0 リリースブログ (公式)](https://astro.build/blog/astro-7/)
- [Upgrade to Astro v7 (公式移行ガイド)](https://docs.astro.build/en/guides/upgrade-to/v7/)
- [Routing / Advanced Routing (公式)](https://docs.astro.build/en/guides/routing/#advanced-routing)
- [Route Caching (公式)](https://docs.astro.build/en/guides/caching/)
- [Content Collections (公式)](https://docs.astro.build/en/guides/content-collections/)
