// @ts-check
import { defineConfig } from 'astro/config';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import sitemap from '@astrojs/sitemap';

// TODO(domain): once the custom domain is set up, change `site` to it
// (e.g. 'https://juanpaez.dev') and remove `base`.
export default defineConfig({
  site: 'https://juanmipaez.github.io',
  trailingSlash: 'ignore',
  // Writes sitemap-index.xml + sitemap-0.xml from `site` (linked in public/robots.txt).
  // Language alternates are already in each page's <head> (hreflang).
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
  // Projects that changed name: old links keep working (static pages that forward to the new one).
  redirects: Object.fromEntries(
    Object.entries({
      'parallel-flight-sort': 'pram-sort-merge',
      'knn-parallel': 'knn-cuda',
      budget: 'wallet-co',
    }).flatMap(([from, to]) => ['', '/es'].map((l) => [`${l}/projects/${from}`, `${l}/projects/${to}`]))
  ),
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    // Code colors come from the --astro-code-* variables in src/styles/tokens.css (both themes).
    shikiConfig: { theme: 'css-variables' },
  },
});
