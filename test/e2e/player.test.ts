import type { Pinia } from 'pinia';
import type { Page } from 'playwright-core';
import { createPage, setup } from '@nuxt/test-utils/e2e';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { uiStrings } from '~/config/uiStrings';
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
const transcriptName = uiStrings[SITE_LOCALE]!.transcript!;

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

  const switchAudio = async(locale: string) => {
    await pickLanguage(page, names.ttlAudio!, labels[locale]!);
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
    await markMedia(page);
  }, 300_000);

  afterAll(async() => {
    await page?.close();
  });

  it('swaps the subtitle track in place, without reloading the media', async() => {
    const before = await playerState(page);
    expect(before.trackEls).toContain(`subtitles:${SITE_LOCALE}`);

    await pickLanguage(page, names.hdgSubtitles!, labels.es!);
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
    await pickLanguage(page, names.hdgSubtitles!, noSubtitleLanguage);
    await waitForSubtitleTrack(page, null);

    const after = await playerState(page);
    expect(after.sameMedia).toBe(true);
    expect(after.emptied).toBe(0);
    expect(after.paused).toBe(false);
  });

  it('re-activates cues when switching back to a language that has them', async() => {
    await pickLanguage(page, names.hdgSubtitles!, labels[SITE_LOCALE]!);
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

    await pickLanguage(page, names.hdgSubtitles!, labels.es!);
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

    await clickPlyrControl(page, CAPTIONS_BUTTON);
    await switchAudio('es');
    expect((await playerState(page)).captionsActive).toBe(true);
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

  it('fills the screen with the video and the transcript, and Escape ends only that', async() => {
    await clickPlyrControl(page, '.plyr__control[data-plyr="fullscreen"]');
    await page.waitForFunction(() => document.querySelector('.player-row--fullscreen') && innerHeight === document.querySelector('.player-row')!.clientHeight);
    const size = await page.evaluate(() => {
      const video = document.querySelector('.plyr video')!.getBoundingClientRect();
      const panel = document.querySelector('.transcript-panel')!.getBoundingClientRect();
      return { video: [video.width, video.height], panel: [panel.width, panel.height], screen: [innerWidth, innerHeight] };
    });
    expect(size.video).toEqual([size.screen[0]! - size.panel[0]!, size.screen[1]]);
    expect(size.panel[1]).toBe(size.screen[1]);

    // The only transcript button in sight
    await clickPlyrControl(page, '.plyr__control--transcript');
    await page.waitForSelector('.transcript-panel', { state: 'detached' });

    await page.keyboard.press('Escape');
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await page.waitForSelector('.player-row--fullscreen', { state: 'detached' });
    expect(await page.locator('.plyr video').count()).toBe(1);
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

  it('shows the transcript under the video on a phone, above the cast bar', async() => {
    await page.close();
    page = await createPage(`/${SITE_LOCALE}/${VIDEO_LANK}`, { viewport: { width: 390, height: 844 } });
    await page.waitForSelector('.plyr video');
    await page.getByRole('button', { name: transcriptName }).click();
    await page.waitForSelector('.cue');
    const box = async(selector: string) => (await page.locator(selector).boundingBox())!;
    const frame = await box('.player-frame');
    expect((await box('.transcript-panel')).y).toBeCloseTo(frame.y + frame.height, 0);

    await page.evaluate(lank => {
      const { $pinia } = (window as unknown as { useNuxtApp: () => { $pinia: Pinia } }).useNuxtApp();
      $pinia.state.value.playback!.cast = { videoKey: lank, loading: false, position: 1e4, duration: 1e4, paused: true };
    }, VIDEO_LANK);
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
});
