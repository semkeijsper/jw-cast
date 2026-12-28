import type { Page } from 'playwright-core';
import { vi } from 'vitest';
import { fetchLanguages, fetchTranslations, fetchVideo } from '~/common/api';
import { languageLabel } from '~/common/languageLabel';

// Nuxt gives the app this one
vi.stubGlobal('$fetch', async(address: string, { query }: { query: Record<string, string> }) => {
  const response = await fetch(`${address}?${new URLSearchParams(query)}`);
  return response.json();
});

// An evergreen "Bible Teachings" short, translated into 400+ languages. Pinned
// rather than clicking whatever the catalog lists first, so the specs do not
// depend on jw.org's weekly rotation.
export const VIDEO_LANK = 'pub-ebtv_1_VIDEO';
export const SITE_LOCALE = 'nl';
export const SITE_CODE = 'O';

// Empty (E2E_BROWSER_CHANNEL="") falls back to Playwright's bundled Chromium,
// which has to be installed separately; the default drives the installed Edge.
const channel = process.env.E2E_BROWSER_CHANNEL ?? 'msedge';

export const browserSetup = {
  browser: true,
  browserOptions: {
    type: 'chromium' as const,
    launch: {
      ...(channel ? { channel } : {}),
      // Playback has to start without a click; the specs drive video.play()
      args: ['--autoplay-policy=no-user-gesture-required'],
    },
  },
};

/** What the app calls its controls in the site language, under jw.org's own keys */
export function resolveNames() {
  return fetchTranslations(SITE_CODE);
}

/**
 * Resolves the exact option labels the language selects will render, and finds
 * a language this video exists in but has no subtitle file for. Both are read
 * from the same API the app uses, so the specs never hardcode jw.org's copy or
 * assume which translations happen to carry subtitles today.
 */
export async function resolveLanguages(locales: string[]) {
  const languages = await fetchLanguages(SITE_CODE);
  const labels = Object.fromEntries(locales.map(locale =>
    [locale, languageLabel(languages.find(l => l.locale === locale)!)]));

  const item = await fetchVideo(SITE_CODE, VIDEO_LANK);
  for (const code of item!.availableLanguages) {
    const language = languages.find(l => l.code === code);
    const video = await fetchVideo(code, VIDEO_LANK);
    if (language && video && !video.files.some(file => file.subtitles)) {
      return { labels, withoutSubtitles: languageLabel(language) };
    }
  }
  throw new Error(`every language of ${VIDEO_LANK} now has subtitles`);
}

/** Waits until the player can show a frame of its video */
export async function waitForData(page: Page) {
  await page.waitForFunction(
    () => ((document.querySelector('.plyr video') as HTMLVideoElement | null)?.readyState ?? 0) >= 2,
    null,
    { timeout: 60_000 },
  );
}

/** Waits for Plyr, then starts muted playback (autoplay is unblocked by a launch flag) */
export async function startPlayback(page: Page) {
  await waitForData(page);
  await page.evaluate(async() => {
    const video = document.querySelector('.plyr video') as HTMLVideoElement;
    video.muted = true;
    await video.play();
  });
  await page.waitForFunction(
    () => ((document.querySelector('.plyr video') as HTMLVideoElement | null)?.currentTime ?? 0) > 1,
    null,
    { timeout: 30_000 },
  );
}

interface Probe {
  video: HTMLVideoElement;
  emptied: number;
}

/** Remembers the media element, so that `playerState` can tell another track from another source */
export async function markMedia(page: Page) {
  await page.evaluate(() => {
    const probe: Probe = { video: document.querySelector<HTMLVideoElement>('.plyr video')!, emptied: 0 };
    probe.video.addEventListener('emptied', () => {
      probe.emptied++;
    });
    Object.assign(window, { probe });
  });
}

export function playerState(page: Page) {
  return page.evaluate(() => {
    const video = document.querySelector<HTMLVideoElement>('.plyr video')!;
    const { probe } = window as unknown as { probe?: Probe };
    return {
      currentTime: video.currentTime,
      paused: video.paused,
      /** `kind:language` for every text track that the browser reads now */
      activeTracks: [...video.textTracks]
        .filter(t => t.mode !== 'disabled')
        .map(t => `${t.kind}:${t.language}`),
      /** `kind:srclang` for every <track> element */
      trackEls: [...video.querySelectorAll('track')].map(t => `${t.kind}:${t.srclang}`),
      captionText: document.querySelector('.plyr__captions')!.textContent,
      captionsActive: !!document.querySelector('.plyr--captions-active'),
      sameMedia: video === probe?.video,
      emptied: probe?.emptied,
    };
  });
}

/** Picks an option in the language field called `name` */
export async function pickLanguage(page: Page, name: string, label: string) {
  const input = page.getByRole('combobox', { name, exact: true });
  const options = page.locator('.v-overlay-container .v-list-item');
  await input.click();
  await options.first().waitFor();
  // Not fill(), which empties the field first
  await page.keyboard.type(label);
  const option = options.filter({ hasText: label }).first();
  await option.waitFor({ state: 'visible', timeout: 15_000 });
  await option.click();
  // Let the media-item fetch and the resulting track swap start
  await page.waitForTimeout(500);
}

/** Waits until the media carries a subtitles track for `locale`, or none at all */
export async function waitForSubtitleTrack(page: Page, locale: string | null) {
  await page.waitForFunction(
    expected => {
      const video = document.querySelector('.plyr video');
      const track = video?.querySelector('track[kind="subtitles"]');
      return expected === null ? !track : track?.getAttribute('srclang') === expected;
    },
    locale,
    { timeout: 30_000 },
  );
}

/** Waits for Plyr to paint a cue from the track for `locale` */
export async function waitForCues(page: Page, locale: string) {
  await page.waitForFunction(
    expected => {
      const video = document.querySelector('.plyr video') as HTMLVideoElement | null;
      const active = [...(video?.textTracks ?? [])].some(t => t.kind === 'subtitles' && t.language === expected && t.mode !== 'disabled');
      return active && (document.querySelector('.plyr__captions')?.textContent ?? '').trim().length > 0;
    },
    locale,
    { timeout: 30_000 },
  );
}

/** Clicks a Plyr control directly — its control bar auto-hides during playback */
export function clickPlyrControl(page: Page, selector: string) {
  return page.evaluate(sel => (document.querySelector(sel) as HTMLElement).click(), selector);
}
