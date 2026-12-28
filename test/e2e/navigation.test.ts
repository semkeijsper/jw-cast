import type { Page } from 'playwright-core';
import { createPage, setup, url } from '@nuxt/test-utils/e2e';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { locales } from '~/config/locales';
import { browserSetup, pickLanguage, resolveNames, SITE_CODE, SITE_LOCALE, VIDEO_LANK } from './helpers';

/** An item of March 2019 that jw.org has in English alone */
const ENGLISH_ONLY = 'pub-jwb_201903_13_VIDEO';

describe('the address', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;

  const path = () => new URL(page.url()).pathname;
  const card = () => page.locator('.v-main .video-card').first();
  const dialog = () => page.locator('.v-dialog');
  const title = () => page.locator('.dialog-title').textContent();
  const opened = () => dialog().waitFor();
  const closed = () => dialog().waitFor({ state: 'detached' });

  beforeAll(async() => {
    names = await resolveNames();
  });
  afterEach(() => page.close());

  it('follows Back, Forward and the close button', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().click();
    await opened();
    const video = path();
    expect(video).toBe(await card().getAttribute('href'));

    await page.goBack();
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);

    await page.goForward();
    await opened();
    expect(path()).toBe(video);

    await page.getByRole('button', { name: names.btnClose, exact: true }).click();
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);
  });

  it('works with the keyboard, and stays on the site after a second Escape', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().focus();
    await page.keyboard.press('Enter');
    await opened();
    await page.waitForFunction(() => document.querySelector('.v-dialog')!.contains(document.activeElement));

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);
    expect(await card().evaluate(card => card === document.activeElement)).toBe(true);
  });

  it('keeps the video open when Escape ends a search for a language', async() => {
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`);
    const field = page.getByRole('combobox', { name: names.lblSubtitles, exact: true });
    await field.click();
    await field.fill('zzzz');
    await page.getByText(names.noSearchResultsText!).waitFor();
    await page.keyboard.press('Escape');
    await page.getByText(names.noSearchResultsText!).waitFor({ state: 'hidden' });
    // Long enough for the video to close
    await page.waitForTimeout(500);
    expect(path()).toBe(`/${SITE_LOCALE}/${VIDEO_LANK}`);
  });

  it('goes on with a search for a language from its list', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    const field = page.locator('.v-main .v-autocomplete input');
    await field.click();
    const found = page.locator('.v-overlay-container .v-list-item');
    await found.first().waitFor();
    await page.keyboard.type('spa');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.type('a');
    await page.waitForTimeout(100);
    await page.keyboard.type('n');
    expect(await field.inputValue()).toBe('spaan');
  });

  it('closes the search on Back on the first page, and what is open over it before that', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    const search = page.locator('.v-dialog.search');
    const field = search.getByRole('textbox');
    const button = page.getByRole('button', { name: names.lnkSearch, exact: true });
    await button.click();
    await field.fill('gilead');
    await search.locator('.video-card').first().click();
    await page.waitForSelector('.dialog-title');

    await page.goBack();
    await page.waitForSelector('.dialog-title', { state: 'detached' });
    await search.locator('.v-select').click();
    const sorts = page.getByRole('option');
    await sorts.first().waitFor();

    await page.goBack();
    await sorts.first().waitFor({ state: 'detached' });
    expect(await field.inputValue()).toBe('gilead');

    await page.goBack();
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);

    // The close button leaves no step behind that Back has to undo
    const steps = () => page.evaluate(() => (history.state as { position: number }).position);
    const before = await steps();
    await button.click();
    await field.waitFor();
    await search.getByRole('button', { name: names.btnClose, exact: true }).last().click();
    await closed();
    await page.waitForTimeout(300);
    expect(await steps()).toBe(before);

    // Escape comes before the browser took the step
    await button.evaluate(async(button: HTMLElement) => {
      button.click();
      await new Promise(resolve => setTimeout(resolve, 5));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await page.waitForTimeout(500);
    expect(await dialog().count()).toBe(0);
    expect(await steps()).toBe(before);
  });

  it('closes a menu on Back, and not the video below it', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().click();
    const menu = page.getByRole('link', { name: '720p' });
    await page.getByRole('button', { name: names.btnDownload, exact: true }).click();
    await menu.waitFor();

    await page.goBack();
    await menu.waitFor({ state: 'detached' });
    expect(await dialog().isVisible()).toBe(true);
  });

  it('loads the page again when a deploy took the player away', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().waitFor();
    await page.route('**/_nuxt/*.js', route => route.abort(), { times: 1 });
    await card().click();
    await page.waitForSelector('.plyr video');
    expect(await page.evaluate(() => performance.getEntriesByType('navigation').map(entry => (entry as PerformanceNavigationTiming).type))).toEqual(['reload']);
  });

  it('stays as it is when the player does not come because the connection is gone', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().waitFor();
    await page.route('**/_nuxt/*.js', route => route.abort());
    await page.route(`${page.url()}/*`, route => route.abort());
    const check = page.waitForEvent('requestfailed', request => request.url() === page.url());
    await card().click();
    expect((await check).isNavigationRequest()).toBe(false);
    // Long enough to load the page again
    await page.waitForTimeout(500);
    expect(await card().isVisible()).toBe(true);
  });

  it('opens a shared video, and the catalog after it', async() => {
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`);
    await opened();
    await page.keyboard.press('Escape');
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);
    expect(await card().isVisible()).toBe(true);
  });

  it('opens a video in English when the site language lacks it', async() => {
    page = await createPage(`/${SITE_LOCALE}/${ENGLISH_ONLY}`);
    await page.waitForSelector('.plyr video');
    expect(await title()).toContain('Mozambique');
  });

  it('returns to the catalog with a message when there is no such video', async() => {
    page = await createPage(`/${SITE_LOCALE}/pub-none_1_VIDEO`);
    await page.getByText(names.MsgNoContent!).waitFor();
    await closed();
    expect(path()).toBe(`/${SITE_LOCALE}`);
  });

  it('keeps the video when the language does not exist', async() => {
    page = await createPage(`/xx/${VIDEO_LANK}`);
    await page.waitForURL(`**/en/${VIDEO_LANK}`);
    await opened();
  });

  it('understands the links of the Vue 2 site', async() => {
    page = await createPage('/#/es');
    await card().waitFor();
    expect(path()).toBe('/es');
  });

  it('asks everything once after a language switch', async() => {
    page = await createPage(`/${SITE_LOCALE}`);
    await card().waitFor();
    const requests: string[] = [];
    page.on('request', request => {
      const asked = /\/mediator\/v1\/(.+?)\?/.exec(request.url())?.[1];
      if (asked) {
        requests.push(asked);
      }
    });

    await pickLanguage(page, names.lnkLanguage!, 'English');
    await page.getByText('Latest Videos').waitFor();
    expect(requests.toSorted()).toEqual([
      'categories/E/LatestVideos',
      'categories/E/StudioMonthlyPrograms',
      'categories/E/StudioNewsReports',
      'categories/E/StudioTalks',
      'languages/E/all',
      'translations/E',
    ]);

    await page.goBack();
    await page.waitForURL(`**/${SITE_LOCALE}`);
    expect(await page.getByRole('combobox', { name: names.lnkLanguage, exact: true }).inputValue()).toBe('');
    expect(await page.locator('.v-main .v-autocomplete__selection-text').textContent()).toBe('Nederlands');
  });

  it('says so in a browser that cannot run it, and in no other', async() => {
    const isShown = () => page.getByText('JW Cast does not work in this browser').isVisible();
    page = await createPage(`/${SITE_LOCALE}`);
    expect(await isShown()).toBe(false);
    await page.close();

    page = await createPage(undefined, { javaScriptEnabled: false });
    await page.goto(url(`/${SITE_LOCALE}/${VIDEO_LANK}`));
    expect(await isShown()).toBe(true);
    await page.close();

    page = await createPage();
    await page.addInitScript(() => {
      window.Function = new Proxy(Function, {
        construct(target, [code]) {
          if (code.includes('??=')) {
            throw new SyntaxError('Unexpected token');
          }
          return new target(code);
        },
      });
    });
    await page.route('**/_nuxt/*.js', route => route.abort());
    await page.goto(url(`/${SITE_LOCALE}`));
    expect(await isShown()).toBe(true);
  });

  it('offers to try again when a video does not load', async() => {
    page = await createPage();
    const requests = `**/media-items/${SITE_CODE}/**`;
    await page.route(requests, route => route.abort());
    await page.goto(url(`/${SITE_LOCALE}/${VIDEO_LANK}`));

    const retry = dialog().getByRole('button', { name: locales[SITE_LOCALE]!.retry });
    await retry.waitFor();
    await page.unroute(requests);
    await retry.click();
    await page.waitForSelector('.plyr video');
  });
});
