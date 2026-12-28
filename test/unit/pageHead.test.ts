import { describe, expect, it, vi } from 'vitest';
import { locales } from '~/config/locales';

const page = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>';

async function load(site = '') {
  vi.stubEnv('NUXT_PUBLIC_SITE_URL', site);
  vi.resetModules();
  return import('../../build/page-head');
}

function read(html: string) {
  const all = (pattern: RegExp) => [...html.matchAll(pattern)].map(match => match.slice(1).join(' '));
  return {
    lang: all(/<html lang="([^"]*)"/g),
    title: all(/<title>([^<]*)<\/title>/g),
    description: all(/<meta name="description" content="([^"]*)"/g),
    url: all(/<meta property="og:url" content="([^"]*)"/g),
    canonical: all(/<link rel="canonical" href="([^"]*)"/g),
    alternates: all(/<link rel="alternate" hreflang="([^"]*)" href="([^"]*)"/g),
  };
}

describe('the head of a page', () => {
  it.each([
    ['/', 'en', 'en', ''],
    ['/index.html', 'en', 'en', ''],
    ['/nl', 'nl', 'nl', 'nl'],
    ['/cmn_hans', 'cmn_hans', 'zh-hans', 'cmn_hans'],
  ])('is in the language of %s', async(route, locale, lang, path) => {
    const { addHead } = await load();
    const { alternates, ...head } = read(addHead(page, route));
    expect(head).toEqual({
      lang: [lang],
      title: [locales[locale]!.title],
      description: [locales[locale]!.description],
      url: [`https://jwcast.semdev.nl/${path}`],
      canonical: [],
    });
    expect(alternates).toHaveLength(Object.keys(locales).length + 1);
    expect(alternates).toContain('x-default https://jwcast.semdev.nl/');
    expect(alternates).toContain('zh-hans https://jwcast.semdev.nl/cmn_hans');
  });

  it.each(['/200.html', '/404.html'])('has no address of its own on %s', async route => {
    const { addHead } = await load();
    expect(read(addHead(page, route))).toEqual({
      lang: ['en'],
      title: [locales.en.title],
      description: [locales.en.description],
      url: [],
      canonical: [],
      alternates: [],
    });
  });

  it('points to staging there', async() => {
    const { addHead, sitemap } = await load('https://example.com/staging');
    expect(read(addHead(page, '/staging/nl')).url).toEqual(['https://example.com/staging/nl']);
    expect(read(addHead(page, '/staging/')).url).toEqual(['https://example.com/staging/']);
    expect(sitemap()).toContain('<loc>https://example.com/staging/nl</loc>');
  });
});

it('lists the root and every language in the sitemap', async() => {
  const { sitemap } = await load();
  const urls = [...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  expect(urls).toEqual(['', ...Object.keys(locales)].map(path => `https://jwcast.semdev.nl/${path}`));
});
