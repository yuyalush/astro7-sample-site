import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Astro 7 は Markdown/MDX を新しいネイティブパイプライン「Sätteri」で処理する。
// remark/rehype プラグインを使わない限りコレクション側の書き方はこれまでと同じ。
const blog = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { blog };
