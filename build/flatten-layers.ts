import type { AtRule } from 'postcss';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import cascadeLayers from '@csstools/postcss-cascade-layers';
import postcss, { atRule, list } from 'postcss';
import { createTheme } from 'vuetify/lib/composables/theme.js';

type ThemeOptions = Exclude<Parameters<typeof createTheme>[0], false | undefined>;

// The bundle can hold component rules ahead of Vuetify's own order statement
const layerOrder = readFileSync(createRequire(import.meta.url).resolve('vuetify/lib/styles/generic/_layers.scss'), 'utf8')
  .replace(/^@use.*$|\/\/.*$/gm, '');

const COLOR_MIX = /color-mix\(in srgb, ?rgb\((var\([\w-]+\))\) (?:calc\((var\([\w-]+\)) ?\* ?100%\)|([\d.]+%)), ?(?:transparent|#0000)\)/g;

// What the minifier makes of a logical side, such as `inset-inline-start`
const LEFT_TO_RIGHT = /:not\(:-webkit-any\((?::lang\(\w+\),?)+\)\)/g;

/**
 * Makes the built stylesheet work from Chromium 85 on, for the TVs that stay
 * there. An older engine drops every rule inside `@layer` (Chromium 99), which
 * is all of Vuetify, so the layers become specificity. Vuetify's theme is
 * layered too and exists only in the browser, so a static copy goes along.
 */
export async function flattenLayers(css: string, theme: ThemeOptions) {
  const themeCss = (defaultTheme: string) => createTheme({ ...theme, defaultTheme }).styles.value;
  const staticTheme = `${themeCss('light')}@media (prefers-color-scheme: dark) {${themeCss('dark')}}`;
  const result = await postcss([
    cascadeLayers(),
    {
      postcssPlugin: 'lower-syntax',
      AtRule: {
        // Chromium 85 and 86 can crash on these rules, so only 88 and later see them
        property(rule) {
          const guard = atRule({ name: 'supports', params: '(aspect-ratio: 1)' });
          if ((rule.parent as AtRule).params !== guard.params) {
            rule.replaceWith(guard.append(rule.clone()));
          }
        },
      },
      // Chromium 85 reads none of these lists, and no page is right to left
      Rule(rule) {
        if (rule.selector.includes(':lang(ae)')) {
          rule.selector = rule.selector.replace(LEFT_TO_RIGHT, '');
          if (rule.selector.includes(':lang(ae)')) {
            rule.remove();
          }
        }
      },
      Declaration(decl) {
        // color-mix() is Chromium 111
        if (decl.value.includes('color-mix(')) {
          decl.value = decl.value.replace(COLOR_MIX, (_, color, opacity, percentage) => `rgba(${color}, ${opacity ?? percentage})`);
        }
        // The two-sided logical properties are Chromium 87, the one-sided ones 69
        if (/^(?:margin|padding)-(?:inline|block)$/.test(decl.prop)) {
          const [start, end = start] = list.space(decl.value);
          decl.replaceWith(
            decl.clone({ prop: `${decl.prop}-start`, value: start }),
            decl.clone({ prop: `${decl.prop}-end`, value: end }),
          );
        }
      },
    },
  ]).process(layerOrder + css + staticTheme, { from: undefined });
  // The site can live in a subfolder, and Nuxt itself makes these addresses
  // relative before a stylesheet for the whole app exists
  return result.css.replaceAll('url(/', 'url(../');
}
