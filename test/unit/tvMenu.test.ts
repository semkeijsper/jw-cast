import { expect, it } from 'vitest';
import { languageOptions, nextInitial } from '~/common/tvMenu';

const language = (locale: string, name: string) => ({ code: locale, locale, name, vernacular: name });
const languages = [language('de', 'Duits'), language('en', 'Engels'), language('fr', 'Frans'), language('nl', 'Nederlands')];

it('puts the likely languages first, and each only once', () => {
  expect(languageOptions(languages, ['nl', 'xx', 'nl', 'en'])).toEqual([
    { value: 'nl', title: 'Nederlands' },
    { value: 'en', title: 'Engels' },
    { value: 'de', title: 'Duits' },
    { value: 'fr', title: 'Frans' },
  ]);
});

it.each([
  ['forward to the next letter', 1, 1, 3],
  ['back to the previous letter', 3, -1, 2],
  ['to the last one after the last letter', 4, 1, 5],
  ['to the first one before the first letter', 1, -1, 0],
])('goes %s', (_, from, direction, to) => {
  expect(nextInitial(['Afar', 'Albanees', 'Arabisch', 'Baskisch', 'Cebuano', 'Catalaans'], from, direction)).toBe(to);
});
