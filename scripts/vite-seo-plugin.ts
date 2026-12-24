// Build-time SEO files and head tags that depend on the deployed address.
//
// VITE_SITE_URL (for example https://tuanpc.example) decides everything here. When it is unset
// nothing absolute is written: no sitemap.xml, no Sitemap line in robots.txt, and no og:url or
// og:image tags, so a build never ships localhost or relative URLs where crawlers need
// absolute ones. The app itself sets canonical and og:image at runtime from window.location (canonical is not
// injected here: react-helmet-async would add a second one).
import { loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';

// Fonts the first paint needs. Matched against the hashed file names in the bundle.
const CRITICAL_FONTS = [
  /unbounded-latin-wght-normal-.*\.woff2$/,
  /wix-madefor-display-latin-wght-normal-.*\.woff2$/,
  /wix-madefor-display-vietnamese-wght-normal-.*\.woff2$/,
];

const normalizeSiteUrl = (value: string | undefined): string => {
  const raw = (value || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+/i.test(raw) && !/localhost|127\.0\.0\.1/i.test(raw) ? raw : '';
};

export default function seoPlugin(): Plugin {
  let siteUrl = '';

  return {
    name: 'tuanpc-seo',

    configResolved(config) {
      const env = loadEnv(config.mode, config.root, 'VITE_');
      siteUrl = normalizeSiteUrl(process.env.VITE_SITE_URL || env.VITE_SITE_URL);
      if (config.command === 'build' && !siteUrl) {
        config.logger.warn('[seo] VITE_SITE_URL is not set: skipping sitemap.xml, the Sitemap line and absolute og:image/og:url tags.');
      }
    },

    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const tags: HtmlTagDescriptor[] = [];
        if (siteUrl) {
          tags.push(
            { tag: 'meta', attrs: { property: 'og:url', content: `${siteUrl}/` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:image', content: `${siteUrl}/og.png` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:image:height', content: '630' }, injectTo: 'head' },
            { tag: 'meta', attrs: { name: 'twitter:image', content: `${siteUrl}/og.png` }, injectTo: 'head' },
          );
        }
        // Only a production build knows the hashed font file names.
        for (const name of Object.keys(ctx.bundle ?? {})) {
          if (CRITICAL_FONTS.some((re) => re.test(name))) {
            tags.push({
              tag: 'link',
              attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${name}`, crossorigin: '' },
              injectTo: 'head-prepend',
            });
          }
        }
        return tags;
      },
    },

    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', 'Disallow: /admin', ''];
      if (siteUrl) robots.push(`Sitemap: ${siteUrl}/sitemap.xml`, '');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') });

      if (siteUrl) {
        const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      }
    },
  };
}
