import { expect, it } from 'vitest';

it('leaves Google Analytics out of every build that does not ask for it', () => {
  expect(useRuntimeConfig().public).not.toHaveProperty('gtag');
});
