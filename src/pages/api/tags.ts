// 注: このエンドポイントは Astro 7.0 の Route Caching デモ用です。
// SSR 環境では prerender = false を設定し context.cache で制御します。
// 静的ビルド (GitHub Pages) では GET のみがプリレンダリングされ、
// cache/routeRules などの SSR 機能は動作しません。

// Astro 7.0: context.cache で maxAge / swr / tags を設定できる (SSR 時のみ有効)。
export function GET(context: import('astro').APIContext) {
	return Response.json({
		tags: ['astro7', 'wsl', 'mdx', 'route-caching', 'advanced-routing'],
		cached: false,
		generatedAt: new Date().toISOString(),
	});
}
