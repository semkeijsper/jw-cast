import type { Locator, Page } from 'playwright-core';
import { createPage, setup, url } from '@nuxt/test-utils/e2e';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { locales } from '~/config/locales';
import { tutorialSteps } from '~/config/tutorialSteps';
import { whatsappChannels } from '~/config/whatsappChannels';
import { browserSetup, pickLanguage, resolveNames, SITE_LOCALE } from './helpers';

describe('the catalog', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;
  /** The first row that scrolls */
  let section: Locator;
  let next: Locator;
  let previous: Locator;

  const row = () => section.locator('.scroll-row');
  const card = (index: number) => section.locator('.video-card').nth(index);
  /** The cards that are in view from edge to edge */
  const inView = () => row().evaluate(element => {
    const { left, right } = element.getBoundingClientRect();
    return [...element.children].flatMap((child, i) => {
      const box = child.getBoundingClientRect();
      return box.left > left - 2 && box.right < right + 2 ? [i] : [];
    });
  });

  beforeAll(async() => {
    names = await resolveNames();
    page = await createPage(`/${SITE_LOCALE}`);
    section = page.locator('section').filter({ has: page.locator('.scroll-row') }).first();
    next = section.getByRole('button', { name: names.btnNext, exact: true });
    previous = section.getByRole('button', { name: names.btnPrevious, exact: true });
    await card(0).waitFor();
  });
  afterAll(() => page.close());

  it('shows that it loads', async() => {
    const slow = await createPage();
    await slow.route('**/categories/**', route => setTimeout(() => route.continue(), 1500));
    await slow.goto(url(`/${SITE_LOCALE}`));
    await slow.getByRole('progressbar').waitFor();
    await slow.locator('.video-card').first().waitFor();
    expect(await slow.getByRole('progressbar').count()).toBe(0);
    await slow.close();
  });

  it('turns a page per click, also when the row still moves', async() => {
    expect(await inView()).toEqual([0, 1, 2]);
    expect(await previous.isDisabled()).toBe(true);

    await next.evaluate((button: HTMLElement) => {
      button.click();
      setTimeout(() => button.click(), 100);
    });
    await expect.poll(inView).toEqual([6, 7, 8]);

    // One click too many does not cost the first click back
    await next.evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });
    await expect.poll(() => next.isDisabled()).toBe(true);
    expect(await inView()).toEqual([9, 10, 11]);
    await previous.click();
    await expect.poll(inView).toEqual([6, 7, 8]);
  });

  it('brings a card whole into view when it gets the focus', async() => {
    await row().evaluate(element => element.scrollTo({ left: 40, behavior: 'instant' }));
    // What the arrow keys of a TV remote do, where Tab scrolls by itself
    await card(3).evaluate((link: HTMLElement) => link.focus({ preventScroll: true }));
    await expect.poll(inView).toEqual([1, 2, 3]);
  });

  it('snaps to a card under a finger', async() => {
    const phone = await createPage(`/${SITE_LOCALE}`, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const phoneRow = phone.locator('.scroll-row').first();
    const second = phoneRow.locator('.video-card').nth(1);
    await second.waitFor();
    await phoneRow.evaluate(element => element.scrollTo({ left: element.clientWidth * 0.7 }));
    await expect.poll(async() =>
      Math.round((await second.boundingBox())!.x - (await phoneRow.boundingBox())!.x)).toBe(0);
    await phone.close();
  });

  it('shows the whole guide, and links to the WhatsApp channel', async() => {
    const { label, link } = whatsappChannels[SITE_LOCALE]!;
    expect(await page.getByRole('link', { name: label }).getAttribute('href')).toBe(link);

    await page.getByRole('button', { name: locales[SITE_LOCALE]!.lnkHelpView }).click();
    for (const { title, body } of tutorialSteps[SITE_LOCALE]!) {
      await page.getByRole('heading', { name: title }).waitFor();
      await page.getByText(body).waitFor();
    }

    await page.setViewportSize({ width: 1280, height: 500 });
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('End');
    const text = page.locator('.v-dialog .v-card-text');
    await expect.poll(() => text.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  });

  it('starts at the first card again in another language', async() => {
    await page.keyboard.press('Escape');
    expect(await inView()).not.toContain(0);

    await pickLanguage(page, names.lnkLanguage!, 'English');
    await page.getByText('Latest Videos').waitFor();
    await expect.poll(inView).toEqual([0, 1, 2]);
  });
});
