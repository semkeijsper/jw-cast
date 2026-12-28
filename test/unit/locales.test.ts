import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { langTag, locales } from '~/config/locales';

describe('the texts', () => {
  it('are all used', () => {
    // The first two are no texts, and build/page-head.ts uses the last
    const others = new Set(['code', 'name', 'description']);
    const source = globSync('app/{app.vue,{common,features,pages}/**/*.{ts,vue}}').map(file => readFileSync(file, 'utf8')).join('\n');
    expect(Object.keys(locales.en).filter(key => !others.has(key) && !source.includes(`'${key}'`))).toEqual([]);
  });

  it.each(Object.entries(locales))('of %s are filled in', (_, locale) => {
    expect(Object.values(locale).filter(text => !text.trim())).toEqual([]);
    // They go into the page as they are
    expect(locale.title + locale.description).not.toMatch(/[&<"$]/);
  });
});

it.each([
  ['nl', 'nl'],
  ['cmn_hans', 'zh-hans'],
  ['pt_pt', 'pt-pt'],
  ['fr_x_acd', 'fr-x-acd'],
])('writes %s as %s', (locale, tag) => {
  expect(langTag(locale)).toBe(tag);
});
