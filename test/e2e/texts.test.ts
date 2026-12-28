import { expect, it } from 'vitest';
import { locales } from '~/config/locales';
import { fetchTexts } from './helpers';

it.each(Object.entries(locales))('jw.org has every text that %s lacks here', async(_, locale) => {
  const theirs = await fetchTexts(locale.code);
  expect(Object.keys(locales.en).filter(key => !(key in locale) && !theirs[key])).toEqual([]);
});
