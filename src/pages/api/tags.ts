export const prerender = false; // オンデマンドレンダリング (Route Cachingの対象にするため)

// Astro 7.0: context.cache で maxAge / swr / tags を設定できる。
// astro.config.mjs の routeRules['/api/tags'] にも既定値 (maxAge: 60, swr: 30) を設定済みで、
// ここでの cache.set() がその既定値を上書きする形になる。
export function GET(context: import('astro').APIContext) {
	if (context.cache.enabled) {
		context.cache.set({ maxAge: 60, swr: 30, tags: ['tags'] });
	}

	return Response.json({
		tags: ['astro7', 'wsl', 'mdx', 'route-caching', 'advanced-routing'],
		cached: context.cache.enabled,
		generatedAt: new Date().toISOString(),
	});
}

// POST /api/tags で tags タグ付きのキャッシュエントリを無効化するデモ用エンドポイント
export async function POST(context: import('astro').APIContext) {
	if (context.cache.enabled) {
		await context.cache.invalidate({ tags: ['tags'] });
	}
	return Response.json({ purged: context.cache.enabled });
}
