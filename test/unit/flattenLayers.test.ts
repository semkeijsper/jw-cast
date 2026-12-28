import { describe, expect, it } from 'vitest';
import { flattenLayers } from '../../build/flatten-layers';

const theme = { themes: { light: { colors: { primary: '#123456' } }, dark: { colors: { primary: '#abcdef' } } } };

const flat = (css: string) => flattenLayers(css, theme);
/** How many layers the rule for `selector` outranks */
function rank(css: string, selector: string) {
  return new RegExp(String.raw`\.${selector}((?::not\(#\\#\))*) ?\{`).exec(css)![1]!.split(':not').length - 1;
}

describe('flattenLayers', () => {
  it('turns the layers into specificity, in the order of Vuetify', async() => {
    const css = await flat(`
.app { color: red }
@layer vuetify-utilities.helpers { .utility { color: red } }
@layer vuetify-components { .component { color: red } }
@layer vuetify-core.reset { .reset { color: red } }`);
    expect(css).not.toContain('@layer');
    const ranks = ['reset', 'component', 'utility', 'app'].map(selector => rank(css, selector));
    expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
    expect(new Set(ranks).size).toBe(4);
  });

  it('adds the theme, dark for a device in dark mode', async() => {
    const [light, dark] = (await flat('')).split('@media (prefers-color-scheme: dark)');
    expect(/:root[^{]*\{[^}]*--v-theme-primary: ([\d,]+)/.exec(light!)![1]).toBe('18,52,86');
    expect(/:root[^{]*\{[^}]*--v-theme-primary: ([\d,]+)/.exec(dark!)![1]).toBe('171,205,239');
  });

  it('keeps @property away from Chromium 85, which can crash on it', async() => {
    const css = await flat('@layer vuetify-components { @property --x { syntax: "*"; inherits: false } }');
    expect(css).toMatch(/@supports \(aspect-ratio: 1\) ?\{\s*@property --x/);
    expect(css.match(/@property/g)).toHaveLength(1);
  });

  it('writes a text colour without color-mix()', async() => {
    const css = await flat(`
.a { color: color-mix(in srgb, rgb(var(--v-theme-on-surface)) calc(var(--v-high-emphasis-opacity) * 100%), transparent) }
.b { background: color-mix(in srgb,rgb(var(--v-theme-on-surface)) 12%,#0000) }`);
    expect(css).toContain('color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity))');
    expect(css).toContain('background: rgba(var(--v-theme-on-surface), 12%)');
  });

  it('keeps the left-to-right side only, without a list of languages', async() => {
    const lists = [':not(:-webkit-any(LIST))', ':not(:is(LIST))', ':-webkit-any(LIST)', ':is(LIST)']
      .map(list => list.replace('LIST', ':lang(ae),:lang(ar),:lang(yi)'));
    const css = await flat(lists.map((list, i) => `.a .b${list},.c${list}{left:${i}px}`).join(''));
    expect(css.replaceAll(String.raw`:not(#\#)`, '')).toContain('.a .b,.c{left:0px}');
    expect(css.match(/left:/g)).toHaveLength(1);
  });

  it('finds the fonts when the site lives in a subfolder', async() => {
    expect(await flat('@font-face { src: url(/_fonts/a.woff2) }')).toContain('url(../_fonts/a.woff2)');
  });

  it('splits the two-sided logical margins and paddings', async() => {
    const css = await flat('.a { margin-inline: var(--start) calc(1px + 2px); padding-block: 3px }');
    expect(css).toContain('margin-inline-start: var(--start); margin-inline-end: calc(1px + 2px)');
    expect(css).toContain('padding-block-start: 3px; padding-block-end: 3px');
  });
});
