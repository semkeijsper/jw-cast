import { join } from 'node:path';
import { prerenderLocales, seoFor, SITE_URL } from './app/config/seoMeta';
import { emitLegacyStylesheets } from './build/legacy-css';
import { COMPAT_PROBE_SCRIPT, legacyCssSwapScript } from './build/legacy-runtime';
import { applyPrerenderSeo } from './build/prerender-seo';

/**
 * Oldest engine the built output is expected to run on: Chromium 85, the browser
 * in Samsung's Tizen 6.5 TVs (2022 models). Later Tizen releases are newer
 * (7.0 ≈ Cr 94, 8.0 ≈ Cr 108) but all of them sit below Vite's default
 * `baseline-widely-available` target, and none of them support CSS cascade
 * layers — which is why build/legacy-css.ts emits flattened twins for them.
 */
const LEGACY_TARGET = 'chrome85';

// Nuxt's default buildAssetsDir. A directory under the public root, and — with
// baseURL prepended — the URL prefix the swap script matches on.
const BUILD_ASSETS_DIR = '_nuxt';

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
    '@nuxt/test-utils/module',
    'nuxt-gtag',
    '@teages/nuxt-legacy',
  ],

  /**
   * plugin-legacy's `nomodule` bundle is no help here: Chromium 85–110 supports
   * ES modules, so every browser we care about takes the *modern* chunks. Only
   * `modernPolyfills` reaches them, so the legacy chunks are turned off and the
   * core-js modules are listed explicitly — `modernPolyfills: true` would infer
   * them from plugin-legacy's own modern baseline (~Cr 105) and miss the ones
   * Tizen 6.5/7 actually lack.
   *
   * Each is called by Vue, Vuetify or vue-router during the first render:
   * `Object.hasOwn` (Cr 93, defaults merge), `Array.at` (Cr 92, vue-router),
   * `findLast` (Cr 97, ripple), `toSorted`/`toReversed`/`toSpliced`/`with`
   * (Cr 110, text highlighting and Vue's reactive array instrumentation).
   */
  legacy: {
    vite: {
      renderLegacyChunks: false,
      modernPolyfills: [
        'es.object.has-own',
        'es.array.at',
        'es.string.at-alternative',
        'es.array.find-last',
        'es.array.find-last-index',
        'es.array.to-sorted',
        'es.array.to-reversed',
        'es.array.to-spliced',
        'es.array.with',
      ],
    },
  },

  // The live site shares this id, so a visit to any other build would count there
  gtag: {
    enabled: process.env.GOOGLE_ANALYTICS === 'true',
    id: 'G-EBSJ0TYTPY',
  },

  devtools: { enabled: true },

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
        {
          // Must be first: it installs the error listeners that catch failures
          // in everything after it, and takes the census of missing methods
          // before the polyfills fill them in.
          innerHTML: COMPAT_PROBE_SCRIPT,
        },
        {
          // Redirects browsers without cascade layers to the flattened
          // stylesheets — must run before the parser reaches the <link> tags,
          // which head scripts do. See build/legacy-css.ts.
          innerHTML: legacyCssSwapScript(`${baseURL}${BUILD_ASSETS_DIR}/`),
        },
        {
          // GitHub Pages SPA: restore the path encoded by 404.html (?p=/path&q=query).
          // Must run as an inline head script so the URL is fixed before the module
          // entry script boots Vue Router — restoring it any later (e.g. onMounted)
          // loses the race against the router resolving "/" and redirecting.
          // The encoded path is app-relative, so the baseURL is prepended back on
          // (a no-op on production, where baseURL is "/").
          innerHTML: String.raw`(function(l,b){var m=/^\?p=(\/[^&]*)(?:&q=([^&]*))?/.exec(l.search);if(m){var p=m[1].replace(/~and~/g,'&');var q=m[2]?'?'+m[2].replace(/~and~/g,'&'):'';window.history.replaceState(null,'',b+p.slice(1)+q+l.hash);}})(window.location,${JSON.stringify(baseURL)});`,
        },
        {
          // The SDK loader captures this callback once, when it runs, and calls
          // it when both of its scripts are ready. useCast listens for the event;
          // nothing else may assign the global.
          innerHTML: `window.__onGCastApiAvailable=function(a){if(a){window.__castApiReady=true;window.dispatchEvent(new Event('castapiavailable'));}};`,
        },
        {
          src: 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1',
          async: true,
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
    families: [{ name: 'Roboto', weights: [100, 300, 400, 500, 700, 900] }],
  },

  eslint: {
    config: {
      standalone: false,
      import: {
        package: 'eslint-plugin-import-lite',
      },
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
      theme: {
        themes: {
          light: { colors: { primary: '#4a6da7' } },
          dark: { colors: { primary: '#4a6da7' } },
        },
      },
      icons: {
        defaultSet: 'mdi',
      },
    },
  },

  typescript: {
    strict: true,
    typeCheck: true,
  },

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

  postcss: {
    plugins: {
      // dvh/svh/lvh are Chromium 108+, cascade layers are 99+ — so Chromium
      // 99–107 takes the modern stylesheet and still needs this. Not cosmetic:
      // `.v-main { height: 100dvh }` sits under `html { overflow-y: hidden }`,
      // so losing it leaves the page with no scroll container at all.
      'postcss-viewport-unit-fallback': {},
    },
  },

  hooks: {
    'nitro:init'(nitro) {
      // Cascade-layer-free twins for browsers that cannot read @layer. Runs on
      // the finished bundles rather than in Vite's per-file PostCSS chain — see
      // CLAUDE.md → Legacy browser support.
      nitro.hooks.hook('compiled', async() => {
        const emitted = await emitLegacyStylesheets(
          join(nitro.options.output.publicDir, BUILD_ASSETS_DIR),
        );
        for (const warning of emitted.flatMap(({ warnings }) => warnings)) {
          nitro.logger.warn(`[legacy-css] ${warning}`);
        }
        nitro.logger.success(`Emitted ${emitted.length} legacy stylesheets`);
      });

      nitro.hooks.hook('prerender:generate', route => {
        if (typeof route.contents !== 'string' || !route.fileName?.endsWith('.html')) {
          return;
        }
        route.contents = applyPrerenderSeo(route.contents, route.route, baseURL);
      });
    },
  },

  vite: {
    build: {
      // Vite's default target is roughly Chromium 107, which no Samsung TV
      // browser reaches — see LEGACY_TARGET.
      target: LEGACY_TARGET,
      cssTarget: LEGACY_TARGET,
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
