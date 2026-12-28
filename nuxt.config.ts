import { readFileSync } from 'node:fs';
import { prerenderLocales, seoFor, SITE_URL } from './app/config/seoMeta';
import { flattenLayers } from './build/flatten-layers';
import { applyPrerenderSeo } from './build/prerender-seo';

const theme = {
  themes: {
    light: { colors: { primary: '#4a6da7' } },
    dark: { colors: { primary: '#4a6da7' } },
  },
};

const field = { density: 'compact', hideDetails: 'auto', variant: 'outlined' } as const;

const defaultSeo = seoFor('en');

// Production is a custom domain served at "/"; the staging deploy is a GitHub Pages
// project page under "/jw-cast-staging/" and sets these two vars in CI.
const baseURL = process.env.NUXT_APP_BASE_URL || '/';
const siteUrlEnv = process.env.NUXT_PUBLIC_SITE_URL || '';

export default defineNuxtConfig({
  compatibilityDate: '2026-07-23',

  // Client-side only — no SSR
  ssr: false,

  modules: [
    'vuetify-nuxt-module',
    '@pinia/nuxt',
    'pinia-plugin-persistedstate/nuxt',
    '@nuxt/eslint',
    '@nuxt/fonts',
    'nuxt-gtag',
  ],

  // The live site shares this id, so a visit to any other build would count there
  gtag: {
    enabled: process.env.GOOGLE_ANALYTICS === 'true',
    id: 'G-EBSJ0TYTPY',
  },

  components: [
    { path: '~/common', pathPrefix: false, extensions: ['vue'] },
    { path: '~/features', pathPrefix: false, extensions: ['vue'] },
  ],

  // One entry per folder: a pattern such as 'features/*' registers nothing
  imports: {
    dirs: ['common', 'features/browse', 'features/search', 'features/player', 'features/cast'],
  },

  app: {
    baseURL,

    // GitHub Pages SPA: handle history-mode routing via 404.html redirect
    head: {
      title: defaultSeo.title,
      meta: [
        { charset: 'utf8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
        { name: 'google', content: 'notranslate' },
        { name: 'title', content: defaultSeo.title },
        { name: 'description', content: defaultSeo.description },
        // Social previews: WhatsApp/Facebook/X crawlers never run JS, so these must be
        // in the served HTML. Per-locale values are patched in by build/prerender-seo.ts.
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'JW Cast' },
        { property: 'og:url', content: SITE_URL },
        { property: 'og:title', content: defaultSeo.title },
        { property: 'og:description', content: defaultSeo.description },
        { property: 'og:image', content: `${SITE_URL}/assets/android-chrome-256x256.png` },
        { property: 'og:image:width', content: '256' },
        { property: 'og:image:height', content: '256' },
        { property: 'og:locale', content: 'en' },
        { name: 'twitter:card', content: 'summary' },
        { name: 'twitter:title', content: defaultSeo.title },
        { name: 'twitter:description', content: defaultSeo.description },
        { name: 'twitter:image', content: `${SITE_URL}/assets/android-chrome-256x256.png` },
        {
          name: 'keywords',
          content:
            'jw.org subtitles, jw.org chromecast subtitles, jw.org download subtitles, jw cast, jw-cast, jw.org ondertiteling, jw ondertiteling, jehovah\'s witnesses convention subtitles',
        },
        { name: 'robots', content: 'index, follow' },
      ],
      // baseURL ends in "/", so these resolve to /assets/… in production and to
      // /jw-cast-staging/assets/… on the staging project page
      link: [
        { rel: 'apple-touch-icon', sizes: '180x180', href: `${baseURL}assets/apple-touch-icon.png` },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${baseURL}assets/favicon-32x32.png` },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: `${baseURL}assets/favicon-16x16.png` },
        { rel: 'manifest', href: `${baseURL}assets/site.webmanifest` },
        { rel: 'mask-icon', href: `${baseURL}assets/safari-pinned-tab.svg`, color: '#4a6da7' },
        { rel: 'shortcut icon', href: `${baseURL}favicon.ico` },
      ],
      script: [
        { innerHTML: readFileSync(new URL('build/head.js', import.meta.url), 'utf8') },
        {
          // GitHub Pages SPA: restore the path encoded by 404.html (?p=/path&q=query).
          // Must run as an inline head script so the URL is fixed before the module
          // entry script boots Vue Router — restoring it any later (e.g. onMounted)
          // loses the race against the router resolving "/" and redirecting.
          // The encoded path is app-relative, so the baseURL is prepended back on
          // (a no-op on production, where baseURL is "/").
          innerHTML: String.raw`(function(l,b){var m=/^\?p=(\/[^&]*)(?:&q=([^&]*))?/.exec(l.search);if(m){var p=m[1].replace(/~and~/g,'&');var q=m[2]?'?'+m[2].replace(/~and~/g,'&'):'';window.history.replaceState(null,'',b+p.slice(1)+q+l.hash);}})(window.location,${JSON.stringify(baseURL)});`,
        },
      ],
    },
  },

  css: [
    'plyr/dist/plyr.css',
    'swiper/css',
    'swiper/css/navigation',
    'swiper/css/scrollbar',
    '~/assets/styles/main.css',
  ],

  fonts: {
    families: [{ name: 'Roboto', weights: [400, 500, 700], styles: ['normal'] }],
  },

  eslint: {
    config: {
      standalone: false,
    },
  },

  piniaPluginPersistedstate: {
    storage: 'cookies',
    cookieOptions: { maxAge: 60 * 60 * 24 * 365 },
  },

  vuetify: {
    moduleOptions: {
      styles: { configFile: 'assets/styles/settings.scss' },
      prefixComposables: ['useLayout'],
    },
    vuetifyOptions: {
      // Vuetify 2 breakpoints; keep in sync with $grid-breakpoints in settings.scss
      display: {
        thresholds: {
          xs: 0,
          sm: 600,
          md: 960,
          lg: 1264,
          xl: 1904,
          xxl: 2560,
        },
      },
      theme,
      icons: { defaultSet: 'mdi-svg' },
      defaults: {
        VAutocomplete: field,
        VBtn: { variant: 'text' },
        VList: { density: 'compact' },
        VSelect: field,
        VSlider: { color: 'primary', density: 'compact', hideDetails: true },
        VTextField: field,
      },
    },
  },

  typescript: { typeCheck: true },

  nitro: {
    prerender: {
      // Static shells per language route so GitHub Pages answers /:language with a
      // real 200 + meta instead of falling through to public/404.html.
      crawlLinks: false,
      // Routes are origin-absolute, so they carry the baseURL — without it the app
      // redirects /:locale to the based path and nitro saves a redirect stub instead
      // of a shell.
      routes: [baseURL, ...prerenderLocales.map(locale => `${baseURL}${locale}`)],
    },
  },

  // Vite minifies already, and cssnano writes `:is()`, which is Chromium 88
  postcss: { plugins: { cssnano: false } },

  hooks: {
    'nitro:init'(nitro) {
      nitro.hooks.hook('prerender:generate', route => {
        if (typeof route.contents !== 'string' || !route.fileName?.endsWith('.html')) {
          return;
        }
        route.contents = applyPrerenderSeo(route.contents, route.route, baseURL);
      });
    },
  },

  vite: {
    plugins: [{
      name: 'flatten-layers',
      apply: 'build',
      enforce: 'post',
      async generateBundle(_, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type === 'asset' && file.fileName.endsWith('.css')) {
            // A new file, so that the hash in its name is that of the final content
            delete bundle[file.fileName];
            // eslint-disable-next-line unicorn/no-this-outside-of-class -- Rollup passes its context as `this`
            this.emitFile({ type: 'asset', name: 'style.css', source: await flattenLayers(String(file.source), theme) });
          }
        }
      },
    }],

    build: {
      // The browser of Samsung's 2022 TVs, the oldest one that has to work
      target: 'chrome85',
      // The layers can only be flattened with all of them in one file
      cssCodeSplit: false,
    },

    define: {
      // config/seoMeta.ts reads this to build canonical/OG URLs. It runs both at
      // build time (nuxt.config, build/prerender-seo.ts) and in the client bundle,
      // where process.env is an empty shim — so inline the value for the client.
      'process.env.NUXT_PUBLIC_SITE_URL': JSON.stringify(siteUrlEnv),
    },

    optimizeDeps: {
      include: [
        'plyr',
        'swiper/modules',
        'swiper/vue',
      ],
    },
  },
});
