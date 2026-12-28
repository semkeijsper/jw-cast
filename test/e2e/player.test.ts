import type { Pinia } from 'pinia';
import type { Page } from 'playwright-core';
import { createPage, setup, url } from '@nuxt/test-utils/e2e';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { locales } from '~/config/locales';
import {
  browserSetup,
  clickPlyrControl,
  markMedia,
  pickLanguage,
  playerState,
  resolveLanguages,
  resolveNames,
  SITE_LOCALE,
  startPlayback,
  VIDEO_LANK,
  waitForCues,
  waitForData,
  waitForSubtitleTrack,
} from './helpers';

const CAPTIONS_BUTTON = '.plyr__control[data-plyr="captions"]';
const transcriptName = locales[SITE_LOCALE]!.transcript;

/**
 * Covers what unit tests structurally cannot: that a subtitle-language switch
 * swaps the <track> on the live media instead of rebuilding the player. It
 * needs a real media pipeline (text tracks, cue rendering, buffered playback),
 * so it runs a real browser against jw.org's live API.
 *
 * The specs share one player session and run in order — each starts from where
 * the previous one left off.
 */
describe('video player', async() => {
  await setup(browserSetup);

  let page: Page;
  let names: Record<string, string>;
  let labels: Record<string, string>;
  let noSubtitleLanguage: string;

  const closeDialog = async() => {
    await page.getByRole('button', { name: names.btnClose, exact: true }).click();
    await page.waitForSelector('.plyr video', { state: 'detached' });
  };

  const seek = (seconds: number) => page.evaluate(seconds => {
    (document.querySelector('.plyr video') as HTMLVideoElement).currentTime = seconds;
  }, seconds);

  const castTo = (position: number | null) => page.evaluate(([videoKey, position]) => {
    const { $pinia } = (window as unknown as { useNuxtApp: () => { $pinia: Pinia } }).useNuxtApp();
    $pinia.state.value.playback!.cast = position === null ? null : { videoKey, loading: false, position, duration: 1e4, paused: true };
  }, [VIDEO_LANK, position] as const);

  /** The video, the transcript and the screen, as [width, height] */
  const sizes = () => page.evaluate(() => {
    const size = (selector: string) => {
      const { width, height } = document.querySelector(selector)!.getBoundingClientRect();
      return [width, height] as const;
    };
    return { video: size('.plyr video'), panel: size('.transcript-panel'), screen: [innerWidth, innerHeight] as const };
  });
  const enterFullscreen = async() => {
    await clickPlyrControl(page, '.plyr__control[data-plyr="fullscreen"]');
    await page.waitForFunction(() => document.querySelector('.fullscreen') && innerHeight === document.querySelector('.player-row')!.clientHeight);
  };
  const leftFullscreen = () => page.waitForSelector('.fullscreen', { state: 'detached' });

  const switchAudio = async(locale: string) => {
    await pickLanguage(page, names.btnSearchFilterAudio!, labels[locale]!);
    await page.waitForSelector(`.plyr track[kind="captions"][srclang="${locale}"]`, { state: 'attached' });
    await waitForData(page);
  };

  beforeAll(async() => {
    names = await resolveNames();
    ({ labels, withoutSubtitles: noSubtitleLanguage } = await resolveLanguages([SITE_LOCALE, 'es']));

    // Desktop viewport: the player has its own transcript button above smAndDown
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`, {
      viewport: { width: 1440, height: 900 },
    });
    await startPlayback(page);
    // Past the intro, which has no words
    await seek(30);
    await markMedia(page);
  }, 300_000);

  afterAll(async() => {
    await page?.close();
  });

  it('swaps the subtitle track in place, without reloading the media', async() => {
    const before = await playerState(page);
    expect(before.trackEls).toContain(`subtitles:${SITE_LOCALE}`);

    await pickLanguage(page, names.lblSubtitles!, labels.es!);
    await waitForSubtitleTrack(page, 'es');
    await waitForCues(page, 'es');

    const after = await playerState(page);
    expect(after.sameMedia).toBe(true);
    expect(after.emptied).toBe(0);
    expect(after.paused).toBe(false);
    expect(after.currentTime).toBeGreaterThan(before.currentTime);
    expect(after.activeTracks).toContain('subtitles:es');
    expect(after.captionText.trim()).not.toBe('');
  });

  it('drops the track for a language that has no subtitles, still without reloading', async() => {
    await pickLanguage(page, names.lblSubtitles!, noSubtitleLanguage);
    await waitForSubtitleTrack(page, null);
    await page.getByText(names.MsgNoContent!).waitFor();

    const after = await playerState(page);
    expect(after.sameMedia).toBe(true);
    expect(after.emptied).toBe(0);
    expect(after.paused).toBe(false);
  });

  it('re-activates cues when switching back to a language that has them', async() => {
    await pickLanguage(page, names.lblSubtitles!, labels[SITE_LOCALE]!);
    await waitForSubtitleTrack(page, SITE_LOCALE);
    await waitForCues(page, SITE_LOCALE);

    const after = await playerState(page);
    expect(after.sameMedia).toBe(true);
    expect(after.emptied).toBe(0);
    expect(after.activeTracks).toContain(`subtitles:${SITE_LOCALE}`);
  });

  it('keeps a manual captions toggle across a subtitle switch', async() => {
    await clickPlyrControl(page, CAPTIONS_BUTTON);
    await page.waitForFunction(
      () => !document.querySelector('.plyr')?.classList.contains('plyr--captions-active'),
      null,
      { timeout: 10_000 },
    );

    await pickLanguage(page, names.lblSubtitles!, labels.es!);
    await waitForSubtitleTrack(page, 'es');

    const off = await playerState(page);
    expect(off.captionsActive).toBe(false);
    expect(off.paused).toBe(false);

    // Turning them back on must show the language that was picked while off
    await clickPlyrControl(page, CAPTIONS_BUTTON);
    await waitForCues(page, 'es');
    expect((await playerState(page)).captionsActive).toBe(true);
  });

  it('keeps the position and the captions choice across an audio-language switch', async() => {
    const before = await playerState(page);
    await clickPlyrControl(page, CAPTIONS_BUTTON);

    // A different audio language is a different file, so this one does reload
    await switchAudio(SITE_LOCALE);

    const after = await playerState(page);
    expect(after.currentTime).toBeGreaterThan(before.currentTime - 1);
    expect(after.currentTime).toBeLessThan(before.currentTime + 5);
    expect(after.captionsActive).toBe(false);
    const playsOn = () => page.waitForFunction(() => !document.querySelector<HTMLVideoElement>('.plyr video')!.paused);
    await playsOn();

    // Changed again before the first one has loaded
    await page.route('**/*.mp4', route => setTimeout(() => route.continue(), 1500));
    await pickLanguage(page, names.btnSearchFilterAudio!, labels.es!);
    await page.waitForSelector('.plyr track[kind="captions"][srclang="es"]', { state: 'attached' });
    expect(await page.evaluate(() => document.querySelector<HTMLVideoElement>('.plyr video')!.readyState)).toBe(0);
    await switchAudio(SITE_LOCALE);
    await page.unroute('**/*.mp4');
    await playsOn();

    await clickPlyrControl(page, CAPTIONS_BUTTON);
    await page.evaluate(() => document.querySelector<HTMLVideoElement>('.plyr video')!.pause());
    await switchAudio('es');
    await page.waitForTimeout(500);
    expect((await playerState(page)).paused).toBe(true);
    expect((await playerState(page)).captionsActive).toBe(true);
  });

  it('listens to the keyboard after a click on the picture', async() => {
    await startPlayback(page);
    await page.locator('.plyr__video-wrapper').click();
    expect((await playerState(page)).paused).toBe(true);
    await page.keyboard.press('k');
    expect((await playerState(page)).paused).toBe(false);
  });

  it('shows the transcript beside the video, and plays a line that is picked', async() => {
    await page.getByRole('button', { name: transcriptName }).last().click();
    const line = page.locator('.cue').nth(20);
    await line.waitFor();
    const frame = (await page.locator('.player-frame').boundingBox())!;
    const panel = (await page.locator('.transcript-panel').boundingBox())!;
    expect(panel.x).toBeCloseTo(frame.x + frame.width, 0);
    expect(panel.height).toBeCloseTo(frame.height, 0);

    const [time, text] = await line.locator('> span').allTextContents();
    await page.locator('.transcript-panel input').fill(text!);
    const hit = page.locator('.cue', { has: page.locator('mark') }).first();
    expect(await hit.locator('mark').textContent()).toBe(text);

    // The search ends, and the list goes to the line that now plays
    await hit.click();
    await page.waitForFunction(() => document.querySelectorAll('.cue')[20]?.classList.contains('cue--active'));
    await page.waitForFunction(() => {
      const list = document.querySelector('.cue-list')!.getBoundingClientRect();
      const active = document.querySelector('.cue--active')!.getBoundingClientRect();
      return Math.abs(active.top + active.height / 2 - list.top - list.height / 2) < 2;
    });
    const [minutes, seconds] = time!.split(':').map(Number);
    expect((await playerState(page)).currentTime).toBeCloseTo(minutes! * 60 + seconds!, -1);
  });

  it('leaves the transcript where it is while words are selected, and jumps from a time', async() => {
    const line = page.locator('.cue').nth(21);
    const words = (await line.locator('> span').last().boundingBox())!;
    await page.mouse.move(words.x + 20, words.y + 10);
    await page.mouse.down();
    await page.mouse.move(words.x + 80, words.y + 10, { steps: 5 });
    const selected = await page.evaluate(() => String(getSelection()));
    expect(selected).not.toBe('');

    await seek(200);
    await page.locator('.resume-btn').waitFor();
    expect((await line.locator('> span').last().boundingBox())!.y).toBe(words.y);
    await page.mouse.up();
    expect(await page.evaluate(() => String(getSelection()))).toBe(selected);
    expect((await playerState(page)).currentTime).toBeGreaterThan(199);

    await line.locator('.cue-time').click();
    await page.locator('.resume-btn').waitFor({ state: 'detached' });
    expect((await playerState(page)).currentTime).toBeLessThan(199);
  });

  it('fills the screen with the video and the transcript, and Escape ends only that', async() => {
    await enterFullscreen();
    const { video, panel, screen } = await sizes();
    expect(video).toEqual([screen[0] - panel[0], screen[1]]);
    expect(panel[1]).toBe(screen[1]);
    expect(await page.locator('.plyr__captions').evaluate(captions => getComputedStyle(captions).fontSize)).toBe('36px');

    // The only transcript button in sight
    await clickPlyrControl(page, '.plyr__control--transcript');
    await page.waitForSelector('.transcript-panel', { state: 'detached' });

    await page.keyboard.press('Escape');
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await leftFullscreen();
    expect(await page.locator('.plyr video').count()).toBe(1);
  });

  it('leaves fullscreen when a TV takes the video over', async() => {
    await enterFullscreen();
    await castTo(10);
    await leftFullscreen();
    await page.waitForFunction(() => !document.fullscreenElement);

    await castTo(null);
    await page.waitForSelector('.plyr video');
    await waitForData(page);
    expect((await playerState(page)).currentTime).toBeCloseTo(10, 0);
  });

  it('starts another video at the beginning, and resumes it when it is opened again', async() => {
    await closeDialog();
    const card = page.locator(`.video-card:not([href$="${VIDEO_LANK}"])`).first();
    await card.click();
    await page.waitForSelector('.plyr video');
    await waitForData(page);
    expect((await playerState(page)).currentTime).toBeLessThan(1.5);

    await startPlayback(page);
    await page.waitForTimeout(2000);
    const before = await playerState(page);
    expect(before.currentTime).toBeGreaterThan(2);
    await closeDialog();

    await card.click();
    await page.waitForSelector('.plyr video');
    await waitForData(page);
    const after = await playerState(page);
    expect(after.currentTime).toBeGreaterThan(before.currentTime - 1);
    expect(after.currentTime).toBeLessThan(before.currentTime + 3);
  });

  it('remembers in the next visit that captions are off', async() => {
    await clickPlyrControl(page, CAPTIONS_BUTTON);
    await page.reload();
    await startPlayback(page);
    expect((await playerState(page)).captionsActive).toBe(false);

    await clickPlyrControl(page, CAPTIONS_BUTTON);
    expect((await playerState(page)).captionsActive).toBe(true);
  });

  it('shows the transcript under the video on a phone, above the cast bar', async() => {
    await page.close();
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`, { viewport: { width: 390, height: 844 } });
    await page.waitForSelector('.plyr video');
    await page.getByRole('button', { name: transcriptName }).click();
    await page.waitForSelector('.cue');
    const box = async(selector: string) => (await page.locator(selector).boundingBox())!;
    const frame = await box('.player-frame');
    expect((await box('.transcript-panel')).y).toBeCloseTo(frame.y + frame.height, 0);

    await castTo(1e4);
    const bar = page.locator('.cast-bar');
    await bar.waitFor();
    const lastLineShows = () => page.waitForFunction(() => {
      const top = document.querySelector('.cast-bar')!.getBoundingClientRect().top;
      const line = [...document.querySelectorAll('.cue')].at(-1)!.getBoundingClientRect();
      return line.top > 0 && line.bottom <= top;
    });
    await lastLineShows();

    await page.getByRole('button', { name: names.btnEnableFullScreen, exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.transcript-panel')!.getBoundingClientRect().top === 0);
    await lastLineShows();
  });

  it('shows the whole video in a low window', async() => {
    const bottom = async(selector: string) => {
      const { y, height } = (await page.locator(selector).boundingBox())!;
      return y + height;
    };
    await page.close();
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`, { viewport: { width: 844, height: 390 } });
    await page.waitForSelector('.plyr video');
    expect(await bottom('.plyr video')).toBeLessThanOrEqual(390);

    // The bar takes from the height of the dialog
    await castTo(10);
    await page.locator('.cast-bar').waitFor();
    await page.waitForFunction(() => {
      const [frame, bar] = ['.player-frame', '.cast-bar'].map(name => document.querySelector(name)!.getBoundingClientRect());
      return frame!.bottom <= bar!.top;
    });

    await page.setViewportSize({ width: 1366, height: 650 });
    await castTo(null);
    await page.waitForSelector('.plyr video');
    expect(await bottom('.v-dialog .v-card-actions')).toBeLessThanOrEqual(650);
    expect((await page.locator('.plyr video').boundingBox())!.height).toBeGreaterThan(350);
  });

  it('offers no transcript in fullscreen on a tablet that was turned after the video opened', async() => {
    await page.close();
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`, { viewport: { width: 800, height: 1100 } });
    await page.waitForSelector('.plyr__controls');
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.getByRole('button', { name: transcriptName }).click();
    await page.waitForSelector('.cue');
    expect(await page.locator('.plyr__control--transcript').count()).toBe(0);
  });

  it('fills the page where the browser has no fullscreen, and Escape ends only that', async() => {
    await page.close();
    page = await createPage(undefined, { viewport: { width: 1280, height: 800 } });
    await page.addInitScript(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { value: false });
      Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false });
    });
    await page.goto(url(`/${SITE_LOCALE}/${VIDEO_LANK}`));
    await waitForData(page);
    await page.getByRole('button', { name: transcriptName }).last().click();
    await page.waitForSelector('.cue');

    await enterFullscreen();
    const { video, panel, screen } = await sizes();
    expect(video).toEqual([screen[0] - panel[0], screen[1]]);

    await page.locator('.plyr__control[data-plyr="fullscreen"]').focus();
    await page.keyboard.press('Escape');
    await leftFullscreen();
    expect(await page.locator('.plyr video').count()).toBe(1);
  });

  it('takes the line of the last language away when the next one has none there', async() => {
    await page.route('**/*.vtt', route => route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      body: 'WEBVTT\n\n59:00.000 --> 59:01.000\nMuch later',
    }));
    await seek(30);
    await page.waitForFunction(() => document.querySelector('.plyr__captions')!.textContent!.trim());

    await pickLanguage(page, names.lblSubtitles!, labels.es!);
    await waitForSubtitleTrack(page, 'es');
    await page.waitForFunction(() => !document.querySelector('.plyr__captions')!.textContent!.trim(), null, { timeout: 10_000 });
  });
});
