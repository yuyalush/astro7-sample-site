import type { Fetchable } from 'astro';
import { FetchState, astro } from 'astro/fetch';

// Astro 7.0: Advanced Routing entrypoint.
// この関数がAstroの既定パイプライン(トレイリングスラッシュ正規化 → リダイレクト →
// セッション → アクション → ミドルウェア → ページレンダリング → i18n → キャッシュ)
// 全体を置き換える。ここでは `astro()` ヘルパーで既定のパイプラインを維持しつつ、
// 前後にカスタムロジックを追加するデモを行っている。
export default {
	async fetch(request: Request): Promise<Response> {
		const state = new FetchState(request);
		const url = new URL(request.url);

		// --- 事前処理: /admin 配下への簡易クッキーガード ---
		if (url.pathname.startsWith('/admin')) {
			const cookie = request.headers.get('cookie') ?? '';
			if (!cookie.includes('admin_session=')) {
				return new Response(null, {
					status: 302,
					headers: { Location: '/' },
				});
			}
		}

		// Astroの既定パイプラインを実行(ページレンダリング、Content Collections等はすべてここで処理される)
		const response = await astro(state);

		// --- 事後処理: 全レスポンスに共通ヘッダーを付与 ---
		response.headers.set('X-Powered-By', 'Astro-7-Sample');
		if (url.pathname.startsWith('/admin')) {
			response.headers.set('x-admin-guard', 'passed');
		}

		return response;
	},
} satisfies Fetchable;
