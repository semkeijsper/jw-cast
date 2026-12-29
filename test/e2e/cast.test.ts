import type { Tv } from './tv';
import type { Page } from 'playwright-core';
import { createPage, setup, url } from '@nuxt/test-utils/e2e';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserSetup, pickLanguage, resolveNames, SITE_LOCALE, startPlayback, VIDEO_LANK, waitForData } from './helpers';
import { installTv } from './tv';

/**
 * Casts to a TV that is not there, through Google's own scripts from gstatic.com.
 * The specs share one session and run in order.
 */
describe('casting', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;

  const bar = () => page.locator('.cast-bar');
  const button = (key: string) => bar().getByRole('button', { name: names[key], exact: true });
  const slider = (key: string) => bar().getByRole('slider', { name: names[key], exact: true });
  const valueOf = async(key: string) => Number(await slider(key).getAttribute('aria-valuenow'));
  const plays = () => page.locator('.plyr video').count();

  const tv = () => page.evaluate(() => {
    const { picked, loaded, media } = (window as unknown as { tv: Tv }).tv;
    return { picked, loaded, media: media() };
  });
  const setTv = (change: Partial<Tv>) => page.evaluate(change => {
    Object.assign((window as unknown as { tv: Tv }).tv, change);
  }, change);

  const open = async() => {
    await page.goto(url(`/${SITE_LOCALE}/${VIDEO_LANK}`));
    await page.getByRole('button', { name: names.lblCast, exact: true }).and(page.locator(':enabled')).waitFor({ timeout: 30_000 });
  };
  const cast = async() => {
    await page.getByRole('button', { name: names.lblCast, exact: true }).click();
    await page.locator('.v-menu .v-list-item').first().click();
  };

  beforeAll(async() => {
    names = await resolveNames();
    page = await createPage();
    page.setDefaultTimeout(8000);
    // The browser of a computer escapes the name
    await page.addInitScript(installTv, 'Tom &amp; Ann&#39;s TV');
    await open();
  });

  afterAll(async() => {
    await page?.close();
  });

  it('says nothing when the device picker is closed, and says it when starting fails', async() => {
    const message = page.getByText(names.msgGeneralErrorDialogBody!);

    await setTv({ fail: 'NotAllowedError' });
    await cast();
    await page.waitForFunction(() => (window as unknown as { tv: Tv }).tv.picked === 1);
    await page.waitForTimeout(500);
    expect(await message.count()).toBe(0);

    await setTv({ fail: 'OperationError' });
    await cast();
    await message.waitFor({ timeout: 5000 });
    expect(await plays()).toBe(1);

    await setTv({ fail: null });
    await page.locator('.v-snackbar').getByRole('button').click();
  });

  it('goes on where the video was, with its title and subtitles', async() => {
    await waitForData(page);
    await page.evaluate(() => {
      document.querySelector<HTMLVideoElement>('.plyr video')!.currentTime = 30;
    });
    await cast();
    await slider('lblProgressBar').waitFor();

    const { loaded } = await tv();
    expect(loaded!.currentTime).toBeCloseTo(30, 0);
    expect(loaded!.media.contentId).toMatch(/\.mp4$/);
    expect(loaded!.media.tracks![0]!.trackContentId).toMatch(/\.vtt$/);
    expect(await bar().textContent()).toContain(loaded!.media.metadata.title);
    expect(await bar().textContent()).toContain('Tom & Ann\'s TV');
    expect(await plays()).toBe(0);
  });

  it('shows a pause, a jump and a volume before the TV confirms them', async() => {
    await setTv({ delay: 1500 });
    await button('btnPause').click();
    await button('btnPlay').waitFor({ timeout: 700 });

    await slider('lblVolumeLevel').press('End');
    expect(await valueOf('lblVolumeLevel')).toBe(1);

    const before = await valueOf('lblProgressBar');
    await bar().getByRole('button', { name: '+10 s' }).click();
    expect(await valueOf('lblProgressBar')).toBeGreaterThan(before + 8);

    await page.waitForTimeout(2000);
    const { media } = await tv();
    expect(media!.playerState).toBe('PAUSED');
    expect(Math.abs(media!.currentTime - await valueOf('lblProgressBar'))).toBeLessThan(1);
    expect(await valueOf('lblVolumeLevel')).toBe(1);
    await setTv({ delay: 0 });
  });

  it('jumps with the mouse and with the keyboard', async() => {
    const track = (await bar().locator('.v-slider').first().boundingBox())!;
    await page.mouse.click(track.x + track.width / 2, track.y + track.height / 2);
    await expect.poll(async() => (await tv()).media!.currentTime).toBeGreaterThan(85);
    await expect.poll(async() => (await tv()).media!.currentTime).toBeLessThan(115);

    await slider('lblProgressBar').press('Home');
    await expect.poll(async() => (await tv()).media!.currentTime).toBe(0);
    await slider('lblProgressBar').press('ArrowRight');
    await expect.poll(async() => (await tv()).media!.currentTime).toBe(1);
  });

  it('jumps when the seek bar is let go, however long it is held', async() => {
    const track = (await bar().locator('.v-slider').first().boundingBox())!;
    const [left, y] = [track.x + track.width / 4, track.y + track.height / 2];
    await page.mouse.move(left, y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.move(left + track.width / 2, y, { steps: 5 });
    await page.waitForTimeout(500);
    expect((await tv()).media!.currentTime).toBe(1);
    expect(await valueOf('lblProgressBar')).toBeGreaterThan(120);

    await page.mouse.up();
    await expect.poll(async() => (await tv()).media!.currentTime).toBeGreaterThan(120);
  });

  it('goes on after a touch that the phone took over', async() => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x?: number, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x && y ? [{ x, y }] : [] });
    const track = (await bar().locator('.v-slider').first().boundingBox())!;
    await touch('touchStart', track.x + track.width / 4, track.y + track.height / 2);
    await touch('touchCancel');
    await expect.poll(async() => (await tv()).media!.currentTime).toBeLessThan(60);

    // A swipe over the page is not the rest of that drag
    await touch('touchStart', track.x + track.width * 0.75, 300);
    await touch('touchMove', track.x + track.width * 0.75, 200);
    await touch('touchEnd');
    const before = await valueOf('lblProgressBar');
    expect(before).toBeLessThan(60);
    await bar().getByRole('button', { name: '+10 s' }).click();
    await expect.poll(async() => (await tv()).media!.currentTime).toBe(before + 10);
  });

  it('mutes, and turns the sound on with the volume', async() => {
    await button('btnMute').click();
    await button('btnUnmute').waitFor();
    expect(await valueOf('lblVolumeLevel')).toBe(0);
    await slider('lblVolumeLevel').press('End');
    await button('btnMute').waitFor();
    expect(await valueOf('lblVolumeLevel')).toBe(1);
  });

  it('leaves the volume where it was let go, while the TV still answers', async() => {
    await setTv({ delay: 150 });
    const track = (await bar().locator('.volume-slider').boundingBox())!;
    const y = track.y + track.height / 2;
    await page.mouse.move(track.x + track.width - 8, y);
    await page.mouse.down();
    for (let x = track.width - 8; x > track.width / 4; x -= 8) {
      await page.mouse.move(track.x + x, y);
      await page.waitForTimeout(20);
    }
    const picked = await valueOf('lblVolumeLevel');
    await page.mouse.up();
    expect(picked).toBeLessThan(0.5);
    await page.waitForTimeout(2500);
    expect(await valueOf('lblVolumeLevel')).toBe(picked);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tv')!).volume.level)).toBe(picked);
    await setTv({ delay: 0 });
  });

  it('switches the subtitles off and on', async() => {
    await button('btnDisableSubtitles').click();
    await button('btnEnableSubtitles').waitFor();
    expect((await tv()).media!.activeTrackIds).toEqual([]);
    await button('btnEnableSubtitles').click();
    await button('btnDisableSubtitles').waitFor();
    expect((await tv()).media!.activeTrackIds).toEqual([1]);
  });

  it('plays the language that is picked here, where it was and as it was', async() => {
    const before = (await tv()).loaded!;
    await button('btnPlay').waitFor();
    await button('btnDisableSubtitles').click();
    await button('btnEnableSubtitles').waitFor();
    const { currentTime } = (await tv()).media!;

    await pickLanguage(page, names.lblSubtitles!, 'English');
    await expect.poll(async() => (await tv()).loaded!.media.tracks![0]!.trackContentId).not.toBe(before.media.tracks![0]!.trackContentId);
    await pickLanguage(page, names.btnSearchFilterAudio!, 'Nederlands');
    await expect.poll(async() => (await tv()).loaded!.media.contentId).not.toBe(before.media.contentId);
    const { loaded, media } = await tv();
    expect(loaded!.currentTime).toBeCloseTo(currentTime, 0);
    expect(media).toMatchObject({ playerState: 'PAUSED', activeTrackIds: [] });
    expect(await plays()).toBe(0);

    await button('btnEnableSubtitles').click();
    await button('btnDisableSubtitles').waitFor();
  });

  it('finds a video again that plays on after the page was closed', async() => {
    await button('btnPlay').click();
    await expect.poll(async() => (await tv()).media!.playerState).toBe('PLAYING');
    await page.goto('about:blank');
    await open();
    await slider('lblProgressBar').waitFor();

    expect((await tv()).picked).toBe(0);
    expect(await plays()).toBe(0);
    const before = await valueOf('lblProgressBar');
    await expect.poll(() => valueOf('lblProgressBar'), { timeout: 5000 }).toBeGreaterThan(before + 1);
  });

  it('follows the TV again after the connection dropped, also in the middle of a drag', async() => {
    const track = (await bar().locator('.v-slider').first().boundingBox())!;
    await page.mouse.move(track.x + track.width / 2, track.y + track.height / 2);
    await page.mouse.down();
    await page.evaluate(() => (window as unknown as { tv: Tv }).tv.drop());
    await bar().waitFor({ state: 'detached' });
    await page.mouse.up();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await button('btnPause').click();
    await button('btnPlay').waitFor();
    await bar().getByRole('button', { name: '−10 s' }).click();

    await expect.poll(async() => {
      const { media } = await tv();
      return [media!.playerState, Math.abs(media!.currentTime - await valueOf('lblProgressBar')) < 1];
    }).toEqual(['PAUSED', true]);
    expect((await tv()).picked).toBe(0);
    await button('btnPlay').click();
    await button('btnPause').waitFor();
  });

  it('shows what the TV does when it never answers', async() => {
    await setTv({ delay: 60_000 });
    await button('btnPause').click();
    await button('btnPlay').waitFor();
    await setTv({ delay: 0 });
    await button('btnPause').waitFor();
  });

  it('plays on here when the TV is switched off, and casts again', async() => {
    await setTv({ delay: 1000 });
    await button('btnPause').click();
    await page.evaluate(() => (window as unknown as { tv: Tv }).tv.lose());
    await bar().waitFor({ state: 'detached' });
    expect(await plays()).toBe(1);

    await setTv({ delay: 0 });
    await cast();
    await slider('lblProgressBar').waitFor();
    const before = await valueOf('lblProgressBar');
    await expect.poll(() => valueOf('lblProgressBar'), { timeout: 5000 }).toBeGreaterThan(before + 1);
  });

  /** A TV that plays nothing connects by itself while the video plays here */
  async function connectWhilePlaying() {
    await page.evaluate(() => {
      (window as unknown as { tv: Tv }).tv.drop();
      localStorage.setItem('tv', JSON.stringify({ ...JSON.parse(localStorage.getItem('tv')!), media: undefined }));
    });
    await bar().waitFor({ state: 'detached' });
    await startPlayback(page);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await bar().waitFor();
    expect(await plays()).toBe(1);
  }

  it('plays a video on here in another audio language, while a TV is connected', async() => {
    const errors: string[] = [];
    page.on('console', message => message.type() === 'error' && errors.push(message.text()));
    await connectWhilePlaying();
    await pickLanguage(page, names.btnSearchFilterAudio!, 'Nederlands');
    await page.waitForSelector('.plyr track[kind="captions"][srclang="nl"]', { state: 'attached' });
    await page.waitForFunction(() => document.querySelector<HTMLVideoElement>('.plyr video')!.currentTime > 0);
    expect(await plays()).toBe(1);
    expect(errors).toEqual([]);
  });

  it('leaves a video that plays here alone until it is paused, and then plays it', async() => {
    await connectWhilePlaying();

    // Plyr pauses for this
    await page.locator('.plyr').hover();
    await page.locator('.plyr [data-plyr="seek"]').hover();
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector<HTMLVideoElement>('.plyr video')!.paused);

    await page.keyboard.press('k');
    await page.locator('.player-overlay').getByRole('button').click();
    await slider('lblProgressBar').waitFor();
    expect((await tv()).loaded!.currentTime).toBeGreaterThan(100);
  });

  it('stops, and plays on here', async() => {
    await button('lblDisconnectCast').click();
    await bar().waitFor({ state: 'detached' });
    await waitForData(page);
    expect((await tv()).media).toBeUndefined();
  });
});
