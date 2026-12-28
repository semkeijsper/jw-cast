import { expect, it } from 'vitest';
import { startLanguage } from '~/common/startLanguage';

it.each([
  ['#/es', 'es'],
  ['#/es/', 'es'],
  ['#es', 'es'],
  ['#/es?a=b', 'es'],
  ['#/cmn_hans', 'cmn_hans'],
])('keeps the language of the link %s', (hash, language) => {
  expect(startLanguage(hash, 'nl-NL')).toBe(language);
});

it.each([
  ['nl-NL', 'nl'],
  ['EN', 'en'],
  ['zh-CN', 'cmn_hans'],
  ['zh', 'cmn_hans'],
  ['zh-TW', 'cmn_hant'],
  ['zh-Hant-HK', 'cmn_hant'],
  ['fil-PH', 'tl'],
  ['nb-NO', 'no'],
  ['nn', 'no'],
])('knows what jw.org calls the browser language %s', (browser, language) => {
  expect(startLanguage('', browser)).toBe(language);
  expect(startLanguage('#/', browser)).toBe(language);
});
