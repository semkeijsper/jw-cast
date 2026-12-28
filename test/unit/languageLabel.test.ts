import { expect, it } from 'vitest';
import { languageLabel } from '~/common/languageLabel';

it.each([
  ['English', 'English', 'English'],
  ['Dutch', 'Nederlands', 'Dutch (Nederlands)'],
])('writes %s, which calls itself %s, as %s', (name, vernacular, label) => {
  expect(languageLabel({ code: 'X', locale: 'xx', name, vernacular })).toBe(label);
});
