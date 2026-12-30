import type { Page } from 'playwright-core';
import { createPage, setup, url } from '@nuxt/test-utils/e2e';
import { beforeAll, describe, expect, it } from 'vitest';
import { browserSetup, resolveLanguages, resolveNames, SITE_LOCALE, VIDEO_LANK } from './helpers';

const SAMSUNG = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36';
const LG = 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 WebAppManager';

// One visit with nothing but a remote; each spec goes on where the last one ended
describe('TV mode', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;
  let labels: Record<string, string>;

  const path = () => new URL(page.url()).pathname;
  const press = async(...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(100);
    }
  };
  // A keyboard does not have these keys
  const pressRemote = (keyCode: number) => page.evaluate(code => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Unidentified', keyCode: code, bubbles: true, cancelable: true }));
  }, keyCode);
  const focused = () => page.evaluate(() => {
    const element = document.activeElement!;
    return element.getAttribute('aria-label') ?? element.textContent!.trim();
  });
  const player = () => page.evaluate(() => {
    const video = document.querySelector('video');
    return {
      plays: !!video && !video.paused,
      time: video?.currentTime ?? 0,
      src: video?.src,
      fullscreen: !!document.fullscreenElement,
    };
  });
  const menu = () => page.locator('.tv-menu__panel');

  beforeAll(async() => {
    names = await resolveNames();
    ({ labels } = await resolveLanguages(['de', 'en', 'nl']));
    page = await createPage(undefined, {
      locale: 'nl-NL',
      userAgent: LG,
      viewport: { width: 1920, height: 1080 },
    });
    await page.goto(url('/'));
  });

  it('opens by itself on a TV, with the focus on the newest video', async() => {
    await page.waitForFunction(() => document.activeElement?.matches('.video-card'));
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);
  });

  it('goes through the rows with the arrow keys', async() => {
    const first = await focused();
    await press('ArrowRight');
    const second = await focused();
    expect(second).not.toBe(first);
    expect(await page.locator('.tv-hero h1').textContent()).toBe(second);

    await press('ArrowDown');
    expect(await page.evaluate(() => [...document.querySelectorAll('.tv-row')]
      .findIndex(row => row.contains(document.activeElement)))).toBe(1);
    await press('ArrowUp', 'ArrowLeft');
    expect(await focused()).toBe(first);
  });

  it('plays a video on the full screen after one press', async() => {
    await press('Enter');
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    expect(await player()).toMatchObject({ plays: true, fullscreen: true });
    expect(path()).toMatch(new RegExp(`^/tv/${SITE_LOCALE}/.`));
  });

  it('seeks and pauses', async() => {
    const { time } = await player();
    await press('ArrowRight', 'ArrowRight');
    await page.waitForFunction(from => document.querySelector('video')!.currentTime > from + 19, time);
    await press('Enter');
    expect((await player()).plays).toBe(false);
  });

  it('plays, pauses and seeks with the buttons for that on a remote', async() => {
    const { time } = await player();
    await pressRemote(415);
    await expect.poll(async() => (await player()).plays).toBe(true);
    await pressRemote(415);
    expect((await player()).plays).toBe(true);
    await pressRemote(19);
    expect((await player()).plays).toBe(false);
    await pressRemote(19);
    expect((await player()).plays).toBe(false);

    await pressRemote(417);
    await page.waitForFunction(from => document.querySelector('video')!.currentTime > from + 9, time);
    const ahead = (await player()).time;
    await pressRemote(412);
    await page.waitForFunction(from => document.querySelector('video')!.currentTime < from - 9, ahead);
    expect((await player()).plays).toBe(false);
  });

  it('switches the audio in a menu, and goes on at the same moment', async() => {
    const before = await player();
    await press('ArrowDown', 'ArrowRight', 'ArrowRight');
    expect(await focused()).toBe(names.btnSearchFilterAudio);
    await press('Enter');
    await menu().waitFor();
    await page.getByRole('option', { name: labels.nl, exact: true }).focus();
    await press('Enter');
    await menu().waitFor({ state: 'detached' });

    await page.waitForFunction(src => {
      const video = document.querySelector('video')!;
      return video.src !== src && video.readyState > 1;
    }, before.src);
    expect(Math.abs((await player()).time - before.time)).toBeLessThan(5);
  });

  it('closes only the menu on the Back key of an LG', async() => {
    await press('Enter');
    await menu().waitFor();
    await page.waitForTimeout(400);
    await pressRemote(461);
    await menu().waitFor({ state: 'detached' });
    await page.waitForTimeout(400);
    expect(path()).toMatch(new RegExp(`^/tv/${SITE_LOCALE}/.`));
  });

  it('closes only the menu on Back, and then the video', async() => {
    await press('Enter');
    await menu().waitFor();
    await page.goBack();
    await menu().waitFor({ state: 'detached' });
    expect(path()).toMatch(new RegExp(`^/tv/${SITE_LOCALE}/.`));

    await page.goBack();
    await page.locator('.tv-screen').waitFor({ state: 'detached' });
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);
    expect(await player()).toMatchObject({ plays: false, fullscreen: false });
    expect(await page.evaluate(() => document.activeElement!.matches('.video-card'))).toBe(true);
  });

  it('closes the video when a TV only ends the full screen', async() => {
    await press('Enter');
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.evaluate(() => document.exitFullscreen());
    await page.locator('.tv-screen').waitFor({ state: 'detached' });
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);
  });

  it('goes from the search field straight to a result, with Enter and with Down', async() => {
    const inResults = () => page.evaluate(() => document.activeElement!.matches('.search .video-card'));
    await page.locator('.tv-bar button').first().focus();
    await press('Enter');
    await page.waitForFunction(() => document.activeElement!.matches('.search input'));
    await page.keyboard.type('video');
    // Before there are results
    await press('Enter');
    await expect.poll(inResults, { timeout: 15_000 }).toBe(true);

    await page.locator('.search input').first().focus();
    await press('ArrowDown');
    await expect.poll(inResults).toBe(true);
    await pressRemote(461);
    await page.locator('.search').waitFor({ state: 'detached' });
  });

  it('leaves for the normal mode from the settings', async() => {
    // Past the row with the video that was just stopped
    await press('ArrowUp', 'ArrowUp', 'ArrowRight');
    expect(await focused()).toBe(names.lblSettings);
    await press('Enter');
    await menu().waitFor();
    await page.waitForTimeout(400);
    await press('ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
    await page.locator('.v-app-bar').waitFor();
    expect(path()).toBe(`/${SITE_LOCALE}`);
  });

  it('starts at the address of a video, and closes to the catalog with something focused', async() => {
    page = await createPage(`/tv/${SITE_LOCALE}/${VIDEO_LANK}`);
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    await press('Enter');
    const before = await player();
    expect(before.plays).toBe(false);

    // A paused video stays paused in another language
    await press('ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'Enter');
    await menu().waitFor();
    await page.getByRole('option', { name: labels.de, exact: true }).focus();
    await press('Enter');
    await page.waitForFunction(src => {
      const video = document.querySelector('video')!;
      return video.src !== src && video.readyState > 1;
    }, before.src);
    expect((await player()).plays).toBe(false);

    await press('Escape');
    await page.waitForFunction(() => document.activeElement?.matches('.video-card'));
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);
  });

  it('works with a pointer that the arrow keys move, as on a Samsung', async() => {
    page = await createPage(undefined, { locale: 'nl-NL', userAgent: SAMSUNG, viewport: { width: 1536, height: 750 } });
    await page.goto(url('/'));
    await page.waitForFunction(() => document.querySelectorAll('.tv-row').length > 2);
    const pointedAt = () => page.evaluate(() => document.activeElement!.matches(':hover'));
    const center = async(selector: string, index: number) => {
      const { x, y, width, height } = (await page.locator(selector).nth(index).boundingBox())!;
      return [x + width / 2, y + height / 2] as const;
    };

    // Two rows fit below the bar of the browser, and what the pointer is at has the focus
    const second = await center('.tv-row:nth-of-type(2) .video-card', 1);
    expect(second[1]).toBeLessThan(750);
    await page.mouse.move(700, 5);
    await page.mouse.move(...second, { steps: 12 });
    expect(await pointedAt()).toBe(true);
    const row = () => page.evaluate(() => document.querySelectorAll('.tv-row__cards')[1]!.scrollLeft);
    expect(await row()).toBe(0);

    // At an edge the row goes on by itself, and stops when the pointer leaves
    await page.mouse.move(1535, second[1], { steps: 12 });
    await expect.poll(row, { timeout: 5000 }).toBeGreaterThan(800);
    await page.mouse.move(700, second[1], { steps: 12 });
    const stopped = await row();
    await page.waitForTimeout(400);
    expect(await row()).toBe(stopped);
    expect(await pointedAt()).toBe(true);
    const down = () => page.evaluate(() => document.querySelector('.tv-rows')!.scrollTop);
    await page.mouse.move(700, 749, { steps: 12 });
    await expect.poll(down, { timeout: 5000 }).toBeGreaterThan(300);

    // Back in a menu stays on the site, also on the first page of a visit
    await page.mouse.move(...await center('.tv-bar button', 1), { steps: 12 });
    expect(await focused()).toBe(names.lblSettings);
    await page.mouse.down();
    await page.mouse.up();
    await menu().waitFor();
    await page.goBack();
    await menu().waitFor({ state: 'detached' });
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);

    // The arrows beside the letters leave the focus in the list, for a remote that also has keys
    await page.getByRole('button', { name: names.lblSettings }).click();
    await menu().getByRole('button', { name: names.lblSubtitles }).click();
    const letters = page.locator('.tv-menu__letters button');
    await letters.last().click();
    expect(await page.evaluate(() => !!document.activeElement!.closest('.tv-menu__list'))).toBe(true);
    await page.goBack();
    await letters.first().waitFor({ state: 'detached' });
    await page.goBack();
    await menu().waitFor({ state: 'detached' });

    // OK works on what the pointer already was at when the page opened
    await page.mouse.move(...second);
    await page.reload();
    await page.waitForFunction(() => document.activeElement?.matches('.video-card'));
    const lank = await page.evaluate(([x, y]) =>
      document.elementFromPoint(x, y)!.closest('a')!.getAttribute('href')!.split('/').at(-1)!, second);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForURL(address => address.pathname.endsWith(lank));
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    expect(await player()).toMatchObject({ plays: true, fullscreen: true });

    // The controls hide under a pointer that stands still, and come back when it moves
    const idle = page.locator('.tv-screen--idle');
    await idle.waitFor();
    await page.waitForTimeout(500);
    expect(await idle.count()).toBe(1);
    await page.mouse.move(second[0] + 30, second[1]);
    await idle.waitFor({ state: 'detached' });
    const { time } = await player();
    await page.locator('.tv-controls__buttons').getByRole('button', { name: names.btnSkipForward }).click();
    await page.waitForFunction(from => document.querySelector('video')!.currentTime > from + 13, time);
    // The controls stay for as long as somebody presses a button
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(1700);
      await page.mouse.down();
      await page.mouse.up();
    }
    expect(await idle.count()).toBe(0);
    expect((await player()).plays).toBe(true);
  });

  it('goes on where a video stopped, also in a later visit', async() => {
    page = await createPage(`/tv/${SITE_LOCALE}`, { viewport: { width: 1920, height: 1080 } });
    await page.waitForFunction(() => document.activeElement?.matches('.video-card'));
    await press('ArrowDown', 'Enter');
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    await page.evaluate(() => {
      const video = document.querySelector('video')!;
      video.currentTime = video.duration / 2;
    });
    await page.waitForFunction(() => !document.querySelector('video')!.seeking);
    const { time } = await player();
    const watched = path();
    await press('Escape');
    await page.locator('.tv-screen').waitFor({ state: 'detached' });
    expect(await page.locator('.tv-row__title').first().textContent()).toBe(names.btnResume);

    await page.reload();
    await page.waitForFunction(() => document.activeElement?.matches('.video-card'));
    await press('Enter');
    await expect.poll(path).toBe(watched);
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    expect(Math.abs((await player()).time - time)).toBeLessThan(15);
  });

  it('plays the next video of the row after the end, and Back goes to its card', async() => {
    const last = path();
    await page.evaluate(() => {
      const video = document.querySelector('video')!;
      video.currentTime = video.duration - 1;
    });
    await page.locator('.tv-next').waitFor({ timeout: 30_000 });
    expect(await focused()).toContain(names.btnPlay);
    await press('Enter');
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 60_000 });
    const next = path();
    expect(next).not.toBe(last);
    expect(await player()).toMatchObject({ plays: true, fullscreen: true });

    await page.goBack();
    await page.locator('.tv-screen').waitFor({ state: 'detached' });
    expect(path()).toBe(`/tv/${SITE_LOCALE}`);
    await page.waitForFunction(href => document.activeElement?.getAttribute('href')?.endsWith(href), next);
    expect(await page.locator('.tv-row__title').first().textContent()).not.toBe(names.btnResume);
  });
});
