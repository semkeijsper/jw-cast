import { readFileSync, writeFileSync } from 'node:fs';
import { flattenLayers } from './build/flatten-layers';
import { addHead, pages, sitemap, siteUrl } from './build/page-head';

const theme = {
  themes: {
    light: { colors: { primary: '#4a6da7' } },
    dark: { colors: { primary: '#4a6da7' } },
  },
};

const field = { density: 'compact', hideDetails: 'auto', variant: 'outlined' } as const;

// Staging is a project page of GitHub, under /jw-cast-staging/
const baseURL = process.env.NUXT_APP_BASE_URL || '/';

export default defineNuxtConfig({
  compatibilityDate: '2026-07-23',

  // Client-side only — no SSR
  ssr: false,

  modules: [
    'vuetify-nuxt-module',
    '@pinia/nuxt',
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
      // build/page-head.ts adds the tags that differ per language
      meta: [
        { name: 'google', content: 'notranslate' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'JW Cast' },
        { property: 'og:image', content: `${siteUrl}/assets/android-chrome-256x256.png` },
        { name: 'twitter:card', content: 'summary' },
        // The staging workflow replaces this one
        { name: 'robots', content: 'index, follow' },
      ],
      // baseURL ends in "/", so these resolve to /assets/… in production and to
      // /jw-cast-staging/assets/… on the staging project page
      link: [
        { rel: 'apple-touch-icon', sizes: '180x180', href: `${baseURL}assets/apple-touch-icon.png` },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${baseURL}assets/favicon-32x32.png` },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: `${baseURL}assets/favicon-16x16.png` },
        { rel: 'manifest', href: `${baseURL}assets/site.webmanifest` },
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
      // With a page of its own, GitHub answers a language with 200 and with tags
      // for search engines and link previews, which run no JavaScript
      routes: pages.map(page => `${baseURL}${page}`),
      // `nl.html`, because GitHub sends `/nl` on to `/nl/` for `nl/index.html`
      autoSubfolderIndex: false,
    },
  },

  // Vite minifies already, and cssnano writes `:is()`, which is Chromium 88
  postcss: { plugins: { cssnano: false } },

  hooks: {
    'nitro:init'(nitro) {
      nitro.hooks.hook('prerender:generate', route => {
        if (route.fileName?.endsWith('.html')) {
          route.contents = addHead(route.contents!, route.route);
        }
      });
    },
    'nitro:build:public-assets'(nitro) {
      writeFileSync(`${nitro.options.output.publicDir}/sitemap.xml`, sitemap());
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

    optimizeDeps: { include: ['plyr'] },
  },
});
