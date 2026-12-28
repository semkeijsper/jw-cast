import type { Page } from 'playwright-core';
import { createPage, setup } from '@nuxt/test-utils/e2e';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { uiStrings } from '~/config/uiStrings';
import { browserSetup, resolveNames, SITE_LOCALE, VIDEO_LANK } from './helpers';

describe('the search', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;

  const dialog = () => page.locator('.v-dialog').first();
  const field = () => dialog().getByRole('textbox').first();
  const cards = () => dialog().locator('.video-card');
  const path = () => new URL(page.url()).pathname;
  const scrollToEnd = () => dialog().locator('.v-infinite-scroll').evaluate(list => list.scrollTo(0, list.scrollHeight));

  beforeAll(async() => {
    names = await resolveNames();
  });
  beforeEach(async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await page.getByRole('button', { name: names.lnkSearch, exact: true }).click();
  });
  afterEach(() => page.close());

  it('loads a page per scroll, and tries a failed one again', async() => {
    await field().fill('jezus');
    await cards().first().waitFor();
    // Categories do not count, so a second page can come along to fill the list
    await page.waitForTimeout(1000);
    const shown = await cards().count();

    await page.route('**/search/results/**', route => route.abort());
    await scrollToEnd();
    const retry = dialog().getByRole('button', { name: uiStrings[SITE_LOCALE]!.retry });
    await retry.waitFor();
    expect(await cards().count()).toBe(shown);

    await page.unroute('**/search/results/**');
    await retry.click();
    await cards().nth(shown).waitFor();
  });

  it('sorts, and is still there after a video', async() => {
    await field().fill('jezus');
    await cards().first().waitFor();
    await dialog().locator('.v-select').click();
    const sorted = page.waitForRequest('**/search/results/**');
    await page.locator('.v-select__content .v-list-item').nth(1).click();
    expect((await sorted).url()).toContain('sort=newest');
    await cards().first().waitFor();

    const href = await cards().first().getAttribute('href');
    await cards().first().click();
    await page.waitForSelector('.dialog-title');
    expect(path()).toBe(href);
    await page.goBack();
    await page.waitForSelector('.dialog-title', { state: 'detached' });
    expect(await cards().first().isVisible()).toBe(true);
  });

  it('opens a pasted link', async() => {
    await field().fill(`https://www.jw.org/en/library/videos/?item=${VIDEO_LANK}&appLanguage=E`);
    await page.waitForURL(`**/${SITE_LOCALE}/${VIDEO_LANK}`);
    await page.waitForSelector('.plyr video');
    expect(await field().inputValue()).toBe('');
  });
});
