import type Plyr from 'plyr';
import type { Ref } from 'vue';
import type { Language, Video } from '~/common/types';
import { useDisplay } from 'vuetify';

// mdi script-text-outline — same icon as the transcript button
const TRANSCRIPT_ICON_PATH = 'M15,20A1,1 0 0,0 16,19V4H8A1,1 0 0,0 7,5V16H5V5A3,3 0 0,1 8,2H19A3,3 0 0,1 22,5V6H20V5A1,1 0 0,0 19,4A1,1 0 0,0 18,5V9L18,19A3,3 0 0,1 15,22H5A3,3 0 0,1 2,19V18H13A2,2 0 0,0 15,20M9,6H14V8H9V6M9,10H14V12H9V10M9,14H14V16H9V14Z';

/**
 * The dialog's local player. One rule: while there is a host element and a
 * media to play, a Plyr instance plays it from `playback.position`; whenever
 * either changes the instance is thrown away and, if both are still there,
 * built again. The <video> is created here rather than in the template, since
 * Plyr rewraps and replaces the element it is given.
 *
 * A subtitle-language switch is the one change that does not rebuild: it only
 * swaps the <track> on the live media.
 */
export function usePlyrPlayer(
  host: Ref<HTMLElement | null>,
  source: {
    // Null whenever nothing should play locally (closed, loading, casting)
    media: Ref<Video | null>;
    captionUrl: Ref<string | null>;
    subtitleUrl: Ref<string | null>;
    poster: Ref<string | undefined>;
    // Resolved against the video, not the raw preference — the track labels and
    // srclangs have to name the language the .vtt is actually in
    videoLanguage: Ref<Language>;
    subtitleLanguage: Ref<Language>;
  },
) {
  const uiStore = useUiStore();
  const playback = usePlaybackStore();
  const { smAndDown } = useDisplay();

  let player: Plyr | undefined;
  let video: HTMLVideoElement | undefined;
  let mount: HTMLElement | undefined;
  // Bumped by every build and destroy, so a build that was still waiting for
  // the Plyr chunk knows it has been superseded
  let generation = 0;
  // The user's captions on/off choice. Plyr also flips its own flag when a
  // track disappears, which is not a choice, so it cannot be read from there
  let captionsEnabled = true;

  function trackEl(kind: 'captions' | 'subtitles', language: Language, src: string) {
    const track = document.createElement('track');
    track.kind = kind;
    track.label = languageLabel(language);
    track.srclang = language.locale;
    track.src = src;
    return track;
  }

  function destroy() {
    generation++;
    // First, so the timeupdate that unloading the media fires cannot zero the position
    video?.removeEventListener('timeupdate', onTimeUpdate);
    player?.destroy();
    // Plyr leaves a copy of the element it was given behind
    if (mount) {
      mount.textContent = '';
    }
    player = undefined;
    video = undefined;
    mount = undefined;
  }

  function onTimeUpdate() {
    // A (re)loading element reports 0 until its metadata is in
    if (video && video.readyState > 0) {
      playback.position = video.currentTime;
    }
  }

  async function build(el: HTMLElement, media: Video) {
    const id = ++generation;
    const { default: Plyr } = await import('plyr');
    if (id !== generation) {
      return;
    }

    const videoEl = document.createElement('video');
    video = videoEl;
    videoEl.className = 'player-video';
    videoEl.controls = true;
    videoEl.crossOrigin = 'anonymous';
    videoEl.playsInline = true;
    if (source.poster.value) {
      videoEl.poster = source.poster.value;
    }
    // Best quality first, so the file the browser starts on is the one Plyr settles on
    for (const file of downloadableFiles(media).toReversed()) {
      const sourceEl = document.createElement('source');
      sourceEl.src = file.progressiveDownloadURL;
      sourceEl.type = file.mimetype;
      // Plyr's quality menu reads the height off this attribute
      sourceEl.setAttribute('size', String(Number.parseInt(file.label, 10)));
      videoEl.append(sourceEl);
    }
    if (source.captionUrl.value) {
      videoEl.append(trackEl('captions', source.videoLanguage.value, source.captionUrl.value));
    }
    if (source.subtitleUrl.value) {
      videoEl.append(trackEl('subtitles', source.subtitleLanguage.value, source.subtitleUrl.value));
    }

    const resume = playback.position;
    if (resume > 0) {
      // Before metadata this only records where playback should start; Plyr
      // reloads the element while picking a quality, so assert it again after
      videoEl.currentTime = resume;
      videoEl.addEventListener('loadedmetadata', () => {
        videoEl.currentTime = resume;
      }, { once: true });
    }
    videoEl.addEventListener('timeupdate', onTimeUpdate);

    mount = el;
    el.append(videoEl);
    player = new Plyr(videoEl, {
      // Plyr's default control bar minus the volume slider on mobile: it crowds
      // out the flex-growing progress bar on narrow portrait viewports. The mute
      // toggle stays; hardware volume keys handle levels there.
      controls: [
        'play-large', 'play', 'progress', 'current-time', 'mute',
        ...(smAndDown.value ? [] : ['volume']),
        'captions', 'settings', 'pip', 'airplay', 'fullscreen',
      ],
      quality: { default: 1080, options: [1080, 720, 480, 360, 240] },
      captions: { active: true, language: source.subtitleLanguage.value.locale, update: true },
      // Few enough options that the settings menu can't soft-lock
      speed: { selected: 1, options: [0.75, 1, 1.25, 1.5] },
      // Fullscreen the whole row so the transcript panel stays visible (desktop)
      ...(smAndDown.value ? {} : { fullscreen: { container: '.player-row' } }),
    });
    player.on('captionsenabled', () => {
      captionsEnabled = true;
    });
    player.on('captionsdisabled', () => {
      captionsEnabled = false;
    });
    player.on('ready', () => {
      injectTranscriptButton();
      syncCaptionLanguage();
    });
  }

  watch([host, source.media], ([el, media]) => {
    destroy();
    if (el && media) {
      build(el, media);
    }
  });
  onBeforeUnmount(destroy);

  // Plyr has no API for extra controls; insert a button into its control bar
  function injectTranscriptButton() {
    const controls = player?.elements.controls;
    if (smAndDown.value || !player || !controls) {
      return;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'plyr__controls__item plyr__control plyr__control--transcript';
    btn.setAttribute('aria-pressed', String(uiStore.transcriptPanel));
    btn.innerHTML
      = `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">`
        + `<path fill="currentColor" d="${TRANSCRIPT_ICON_PATH}"/></svg>`
        + '<span class="plyr__sr-only">Transcript</span>';
    btn.addEventListener('click', () => uiStore.setTranscriptPanel(!uiStore.transcriptPanel));
    const fullscreenBtn = player.elements.buttons.fullscreen;
    if (fullscreenBtn && fullscreenBtn.parentElement === controls) {
      fullscreenBtn.before(btn);
    }
    else {
      controls.append(btn);
    }
  }

  watch(() => uiStore.transcriptPanel, open => {
    player?.elements.controls
      ?.querySelector('.plyr__control--transcript')
      ?.setAttribute('aria-pressed', String(open));
  });

  // Plyr persists the last caption language it was told about (localStorage)
  // and that stored value wins over config.captions.language on every setup,
  // so the selected subtitle language has to be re-asserted rather than assumed.
  function syncCaptionLanguage() {
    const locale = source.subtitleLanguage.value.locale;
    if (!player || !source.subtitleUrl.value) {
      return;
    }
    // Plyr leaves captions.currentTrack pointing at a stale index when the
    // selected track disappears, so player.language only reports the truth
    // while captions are actually on (currentTrack is -1 otherwise)
    if (player.currentTrack !== -1 && player.language === locale) {
      return;
    }
    // The language setter is non-passive: it selects the track and forces
    // captions on, clobbering the user's own toggle — put that back
    const wanted = captionsEnabled;
    player.language = locale;

    // Plyr only refreshes its reference to the selected track node when the
    // track *index* changes. Swapping one subtitle track for another reuses
    // the index, so Plyr keeps re-enabling the track it just dropped and the
    // new one is never put into rendering mode. Its cue lookup goes by index
    // and is already correct, so only the mode has to be applied by hand.
    // 'hidden' means "cues live, but the browser does not draw them" — Plyr
    // draws them itself behind its own captions-active class, so this is also
    // safe to apply while captions are toggled off, and it is what makes them
    // show the right language when they are toggled back on.
    for (const track of video?.textTracks ?? []) {
      if (track.kind === 'subtitles' && track.language === locale) {
        track.mode = 'hidden';
      }
    }

    if (!wanted) {
      player.toggleCaptions(false);
    }
  }

  // A subtitle-language switch changes only the <track>, never the video file.
  // Plyr runs with captions.update, so it re-reads media.textTracks on
  // addtrack/removetrack — swapping the element in place keeps playback
  // running. Only kind="subtitles" is touched; the kind="captions" track
  // belongs to the audio language.
  watch(source.subtitleUrl, url => {
    const media = video;
    if (!player || !media) {
      return;
    }

    // Dropping the active track makes Plyr switch captions off and emit
    // captionsdisabled, which is not a user choice — snapshot the preference
    // first and put it back once the swap has settled
    const wanted = captionsEnabled;

    for (const t of media.querySelectorAll('track[kind="subtitles"]')) {
      t.remove();
    }

    if (!url) {
      setTimeout(() => {
        captionsEnabled = wanted;
      });
      return;
    }

    // Plyr only registers a track once its own addtrack handler has populated
    // captions.meta, so select the language after that handler — never on the
    // same tick as the append
    media.textTracks.addEventListener('addtrack', () => {
      captionsEnabled = wanted;
      syncCaptionLanguage();
    }, { once: true });
    media.append(trackEl('subtitles', source.subtitleLanguage.value, url));
  });

  // Escape while in fullscreen should only exit fullscreen (browser default),
  // not also bubble into Vuetify's overlay and close the whole dialog
  function onKeydownCapture(e: KeyboardEvent) {
    if (e.key === 'Escape' && document.fullscreenElement) {
      e.stopImmediatePropagation();
    }
  }

  // Mobile rotate-to-fullscreen: entering landscape while playing goes
  // fullscreen; returning to portrait always leaves it
  const landscapeQuery = window.matchMedia('(orientation: landscape)');
  function onOrientationChange(e: MediaQueryListEvent) {
    if (!smAndDown.value || !player) {
      return;
    }
    if (e.matches) {
      // requestFullscreen needs transient user activation; without it the
      // browser rejects anyway, so skip instead of throwing (e.g. rotating
      // long after the last tap, or the devtools rotate button)
      if (navigator.userActivation?.isActive) {
        player.fullscreen.enter();
      }
    }
    else if (player.fullscreen.active) {
      player.fullscreen.exit();
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydownCapture, true);
    landscapeQuery.addEventListener('change', onOrientationChange);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydownCapture, true);
    landscapeQuery.removeEventListener('change', onOrientationChange);
  });

  function seekTo(seconds: number) {
    if (player) {
      player.currentTime = seconds;
    }
  }

  return { seekTo };
}
