import { langTag, locales } from '../app/config/locales';

export const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'https://jwcast.semdev.nl';

/** The pages for search engines: the root, which picks a language, and one per language */
export const pages = ['', ...Object.keys(locales)];

const alternates = pages.map(page =>
  `<link rel="alternate" hreflang="${page ? langTag(page) : 'x-default'}" href="${siteUrl}/${page}">`);

/**
 * Adds what differs per language to the page that Nuxt makes for `route`.
 *
 * Without a canonical link on purpose: Chrome on Android shares that address
 * instead of the one of the video that is open.
 */
export function addHead(html: string, route: string): string {
  const page = route.split('/').at(-1)!.replace('index.html', '');
  const { title, description } = locales[page] ?? locales.en;
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
  ];
  // Not for 200.html and 404.html, which can answer for any address
  if (pages.includes(page)) {
    tags.push(`<meta property="og:url" content="${siteUrl}/${page}">`, ...alternates);
  }
  return html
    .replace('<html', `<html lang="${langTag(locales[page] ? page : 'en')}"`)
    .replace('</head>', `${tags.join('')}</head>`);
}

export function sitemap(): string {
  const urls = pages.map(page => `<url><loc>${siteUrl}/${page}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
