<template>
  <div class="video-player" :class="{ 'video-player--fullscreen': fullscreen }" @touchcancel="endTouch">
    <video
      ref="video"
      controls
      crossorigin="anonymous"
      playsinline
      :poster="poster"
      @error="emit('error')"
      @pause="onPause"
      @play="playing = true"
      @timeupdate="onTimeUpdate"
    >
      <!-- Best quality first, so the browser starts on the file that Plyr settles on -->
      <source
        v-for="file in downloadableFiles(media)"
        :key="file.checksum"
        :size="Number.parseInt(file.label)"
        :src="file.progressiveDownloadURL"
        :type="file.mimetype"
      >

      <track
        v-if="captionUrl && audioLanguage"
        kind="captions"
        :label="languageLabel(audioLanguage)"
        :src="captionUrl"
        :srclang="audioLanguage.locale"
      >

      <track
        v-if="subtitleUrl && subtitleLanguage"
        kind="subtitles"
        :label="languageLabel(subtitleLanguage)"
        :src="subtitleUrl"
        :srclang="subtitleLanguage.locale"
        @load="showLine"
      >
    </video>

    <!-- In fullscreen the dialog's own button is out of sight -->
    <Teleport v-if="controls && withTranscript" :to="controls">
      <button
        :aria-label="languageStore.t('transcript')"
        :aria-pressed="transcript"
        class="plyr__controls__item plyr__control plyr__control--transcript"
        type="button"
        @click="transcript = !transcript"
      >
        <svg viewBox="0 0 24 24"><path :d="mdiScriptTextOutline" /></svg>
      </button>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import type { Language, Video } from '~/common/types';
import type { TextKey } from '~/config/locales';
import { mdiScriptTextOutline } from '@mdi/js';
import Plyr from 'plyr';

/** What the types of Plyr leave out. `active` is what the visitor chose, also while there is nothing to show */
interface PlyrState {
  captions: { active: boolean; language: string; currentTrack: number };
  storage: { get: (key: string) => unknown };
}

/**
 * Plays one file set from `playback.position`. Another audio language is
 * another set, so give it a `key`; other subtitles only change the <track>.
 */
const props = defineProps<{
  media: Video;
  poster?: string;
  audioLanguage?: Language;
  captionUrl: string | null;
  subtitleLanguage?: Language;
  subtitleUrl: string | null;
}>();

const emit = defineEmits<{ error: [] }>();
const playing = defineModel<boolean>('playing', { required: true });
const transcript = defineModel<boolean>('transcript', { required: true });
const fullscreen = defineModel<boolean>('fullscreen', { required: true });

const languageStore = useLanguageStore();
const playback = usePlaybackStore();
const { smAndDown, width, height } = useDisplay();

const video = useTemplateRef('video');
const controls = shallowRef<HTMLElement | null>(null);
let player: Plyr & PlyrState | undefined;
// Plyr takes its container once, so a tablet that is turned keeps what it has
const withTranscript = !smAndDown.value;

defineExpose({ video });

function onTimeUpdate() {
  // A video reports 0 while it loads, and once more when it is taken away
  if (player && video.value!.readyState > 0) {
    playback.position = video.value!.ended ? 0 : video.value!.currentTime;
  }
}

// Plyr pauses while the seek bar is dragged, and plays on after that
function onPause() {
  playing.value = !video.value!.paused || !!player!.elements.container!.querySelector('[play-on-seeked]');
}

// Plyr looks for the language again when a track is added, but it misses a
// <track> that changed. Its public setter would switch captions on
function selectSubtitles() {
  Object.assign(player!.captions, { language: props.subtitleLanguage?.locale ?? '', currentTrack: -1 });
  video.value!.textTracks.dispatchEvent(new Event('addtrack'));
}

// A file without a line at this moment reports no change, and the line of the
// last language would stay
function showLine(event: Event) {
  (event.target as HTMLTrackElement).track.dispatchEvent(new Event('cuechange'));
}

const plyrTexts: Record<string, TextKey> = {
  play: 'btnPlay',
  pause: 'btnPause',
  mute: 'btnMute',
  unmute: 'btnUnmute',
  volume: 'lblVolumeLevel',
  seek: 'lblProgressBar',
  enableCaptions: 'btnEnableSubtitles',
  disableCaptions: 'btnDisableSubtitles',
  enterFullscreen: 'btnEnableFullScreen',
  exitFullscreen: 'btnDisableFullScreen',
  captions: 'lblSubtitles',
  disabled: 'lblOff',
  settings: 'lblSettings',
  quality: 'lblQuality',
  speed: 'lblSpeed',
  normal: 'lblPlaybackRateNormal',
};

onMounted(() => {
  video.value!.currentTime = playback.position;
  player = new Plyr(video.value!, {
    // The default bar, without the volume slider on a phone: the seek bar needs its room
    controls: [
      'play-large', 'play', 'progress', 'current-time', 'mute',
      ...(withTranscript ? ['volume'] : []),
      'captions', 'settings', 'pip', 'airplay', 'fullscreen',
    ],
    quality: { default: 1080, options: [1080, 720, 480, 360, 240] },
    captions: { active: true, update: true },
    // Plyr has English for a text that is not in yet
    i18n: Object.fromEntries(Object.entries(plyrTexts)
      .map(([name, key]) => [name, languageStore.t(key)])
      .filter(([, text]) => text)),
    // Few enough options that the settings menu can't soft-lock
    speed: { selected: 1, options: [0.75, 1, 1.25, 1.5] },
    // The whole row, so that the transcript stays in sight
    ...(withTranscript ? { fullscreen: { container: '.player-row' } } : {}),
  }) as Plyr & PlyrState;
  // Plyr saves that captions were switched off, and does not read it back
  player.captions.active = player.storage.get('captions') !== false;
  // So that a click on the picture gives it the focus, and with that the keyboard
  player.elements.container!.tabIndex = -1;
  player.on('enterfullscreen', () => {
    fullscreen.value = true;
  });
  player.on('exitfullscreen', () => {
    // Not before the dialog has seen the Escape that ended it, and would close
    setTimeout(() => {
      fullscreen.value = false;
    });
  });
  controls.value = player.elements.controls;
  selectSubtitles();
});

watch(() => props.subtitleUrl, selectSubtitles, { flush: 'post' });

onBeforeUnmount(() => {
  playing.value = false;
  // Not there yet when the TV takes over from a player that another audio language just replaced
  if (!player) {
    return;
  }
  if (player.pip) {
    player.pip = false;
  }
  if (fullscreen.value) {
    player.fullscreen.exit();
    fullscreen.value = false;
  }
  player.destroy();
  player = undefined;
});

// Turning a phone on its side fills the screen, and turning it back ends that
watch(() => width.value > height.value, landscape => {
  if (!smAndDown.value || landscape === fullscreen.value) {
    return;
  }
  if (!landscape) {
    player!.fullscreen.exit();
  }
  // Without a recent tap the browser refuses
  else if (navigator.userActivation?.isActive) {
    player!.fullscreen.enter();
  }
});
</script>

<style>
.video-player {
  --fit: cover;
  height: 100%;
}
.video-player--fullscreen {
  --fit: contain;
}
.video-player .plyr {
  height: 100%;
  --plyr-font-size-xlarge: 36px;
  --plyr-font-size-large: 22px;
}
.video-player video {
  object-fit: var(--fit);
}
.video-player .plyr__poster {
  background-size: var(--fit);
}
/* Plyr does this only when it fills the screen by itself, without the transcript */
@media (min-width: 1024px) {
  .video-player--fullscreen .plyr__captions {
    font-size: var(--plyr-font-size-xlarge);
  }
}
.plyr__control--transcript[aria-pressed='true'] {
  background: var(--plyr-color-main, #00b3ff);
}
/* Behind the transcript button, which comes in last */
.video-player .plyr__control[data-plyr='fullscreen'] {
  order: 1;
}
</style>
