<template>
  <v-dialog
    :aria-label="video?.title"
    class="tv-player"
    :close-on-back="false"
    fullscreen
    :model-value="open"
    transition="fade-transition"
    @after-leave="onClosed"
    @update:model-value="close"
  >
    <div
      ref="screen"
      class="tv-screen"
      :class="{ 'tv-screen--idle': !shown }"
      tabindex="-1"
      @click="onClick"
      @keydown="onKeydown"
      @mousemove="onMove"
    >
      <video
        v-if="open && file && !broken"
        ref="media"
        crossorigin="anonymous"
        playsinline
        :poster="video?.images.wss?.lg"
        preload="auto"
        :src="file.progressiveDownloadURL"
        @canplay="waiting = false"
        @ended="onEnded"
        @error="broken = true"
        @loadedmetadata="onLoaded"
        @loadstart="waiting = true"
        @pause="onPause"
        @play="onPlay"
        @playing="waiting = false"
        @seeked="waiting = false"
        @timeupdate="onTimeUpdate"
        @waiting="waiting = true"
      >
        <track
          v-if="subtitleUrl && !languageStore.tvSubtitlesOff"
          :key="subtitleUrl"
          ref="track"
          kind="subtitles"
          :src="subtitleUrl"
          @cuechange="showLines"
        >
      </video>

      <div v-if="open && (failed || broken)" class="tv-screen__center"><LoadFailed @retry="onRetry" /></div>

      <div v-else-if="open && (waiting || !file)" class="tv-screen__center">
        <v-progress-circular indeterminate size="72" />
      </div>

      <div v-if="lines && !languageStore.tvSubtitlesOff" class="tv-subtitles"><span>{{ lines }}</span></div>

      <TvUpNext v-if="open && finished && next" :video="next" @close="close" @play="playNext" />

      <div v-else-if="!finished" class="tv-controls">
        <h1 class="tv-controls__title">{{ video?.title }}</h1>

        <div class="tv-controls__bar">
          <div class="tv-controls__times">
            <span>{{ formatTime(position) }}</span>
            <span>{{ formatTime(duration) }}</span>
          </div>

          <div
            ref="bar"
            :aria-label="languageStore.t('lblProgressBar')"
            :aria-valuemax="Math.round(duration)"
            aria-valuemin="0"
            :aria-valuenow="Math.round(position)"
            :aria-valuetext="formatTime(position)"
            class="tv-seek"
            role="slider"
            tabindex="0"
            @click="onClickBar"
          >
            <div class="tv-seek__done" :style="{ width: `${duration ? position / duration * 100 : 0}%` }" />
          </div>

          <div class="tv-controls__buttons">
            <v-btn
              :aria-label="languageStore.t(playing ? 'btnPause' : 'btnPlay')"
              :icon="playing ? mdiPause : mdiPlay"
              @click="togglePlay"
            />

            <v-btn v-for="{ key, icon, title } in menuItems.slice(0, 2)" :key="key" :prepend-icon="icon" @click="menu = key">
              {{ title }}
            </v-btn>

            <v-btn :prepend-icon="mdiCog" @click="menu = ''">{{ languageStore.t('lblSettings') }}</v-btn>

            <!-- For a pointer, which has no arrow keys to seek with -->
            <v-btn
              :aria-label="languageStore.t('btnSkipBack')"
              class="tv-controls__end"
              :icon="mdiRewind5"
              @click="seekTo(position - 5, 400)"
            />

            <v-btn :aria-label="languageStore.t('btnSkipForward')" :icon="mdiFastForward15" @click="seekTo(position + 15, 400)" />

            <v-btn
              :aria-label="languageStore.t('btnPlayFromBeginning')"
              :disabled="!duration"
              :icon="mdiRestart"
              @click="restart"
            />

            <v-btn v-if="next" :aria-label="languageStore.t('btnNext')" :icon="mdiSkipNext" @click="playNext" />
          </div>
        </div>
      </div>
    </div>
  </v-dialog>

  <TvMenu v-model="menu" :items="menuItems" name="player" />
  <v-snackbar v-model="notFound" location="top">{{ languageStore.t('MsgNoContent') }}</v-snackbar>

  <v-snackbar :model-value="open && !languageStore.tvSubtitlesOff && subtitlesFailed">
    {{ languageStore.t('lblSubtitles') }}: {{ languageStore.t('loadFailed') }}
  </v-snackbar>
</template>

<script setup lang="ts">
import type { TvMenuItem } from '~/common/tvMenu';
import type { Video } from '~/common/types';
import { mdiCog, mdiFastForward15, mdiPause, mdiPlay, mdiQualityHigh, mdiRestart, mdiRewind5, mdiSkipNext, mdiSpeedometer } from '@mdi/js';

/** `next` is what plays after this video */
const props = defineProps<{ next?: Video }>();
/** With the key of the last video */
const emit = defineEmits<{ closed: [lank: string] }>();

const languageStore = useLanguageStore();
const router = useRouter();
const playback = usePlaybackStore();
const watching = useWatchingStore();
const {
  lank,
  video,
  isMissing,
  failed,
  retry,
  availableLanguages,
  audioLanguage,
  videoMedia,
  subtitleLanguage,
  subtitleUrl,
  subtitlesFailed,
  retrySubtitles,
} = useMediaItems();
const { open, close, focusOpener, notFound } = useOpenVideo(
  () => `/tv/${languageStore.siteLanguage}`,
  () => isMissing.value,
);

function onClosed() {
  focusOpener();
  // Vuetify still has to take the dialog away, with the focus in it
  setTimeout(() => emit('closed', lank.value));
}

const media = useTemplateRef('media');
const screen = useTemplateRef('screen');
const bar = useTemplateRef('bar');

// Best quality first
const quality = ref<string>();
const files = computed(() => (videoMedia.value ? downloadableFiles(videoMedia.value) : []));
const file = computed(() => files.value.find(({ label }) => label === quality.value) ?? files.value[0]);

// Whether it should play, so that another file of a paused video stays paused
let wanted = true;
const playing = ref(false);
const waiting = ref(false);
const broken = ref(false);
const duration = ref(0);
const finished = ref(false);
watch([file, open], () => {
  broken.value = false;
});
const target = ref<number>();
let jump: ReturnType<typeof setTimeout>;
watch(lank, key => {
  clearTimeout(jump);
  target.value = undefined;
  playback.position = watching.get(key)?.position ?? 0;
  duration.value = 0;
  finished.value = false;
}, { immediate: true });

let savedAt = 0;
function save() {
  if (duration.value) {
    savedAt = playback.position;
    watching.save({ lank: lank.value, position: playback.position, duration: duration.value });
  }
}

function onRetry() {
  broken.value = false;
  wanted = true;
  retry();
}
function onLoaded() {
  // Another file of the same video goes on where the last one was
  media.value!.currentTime = playback.position;
  media.value!.playbackRate = Number(speed.value);
  duration.value = media.value!.duration;
  if (wanted) {
    play();
  }
}
function play() {
  wanted = true;
  // A browser can refuse, and then the button still says play
  media.value?.play().catch(() => {});
}
function onTimeUpdate() {
  // A video reports 0 while it loads
  if (media.value && media.value.readyState > 0) {
    playback.position = media.value.currentTime;
    // A TV that is switched off gives no sign
    if (Math.abs(playback.position - savedAt) >= 10) {
      save();
    }
  }
}
function onPlay() {
  finished.value = false;
  playing.value = true;
  wake();
}
function onPause() {
  playing.value = false;
  wake();
}
function onEnded() {
  playback.position = 0;
  save();
  if (menu.value === undefined) {
    finish();
  }
}
function finish() {
  if (props.next) {
    finished.value = true;
  }
  else {
    close();
  }
}
// The button with the focus goes away
watch(finished, now => {
  if (!now) {
    screen.value?.focus();
  }
});
function playNext() {
  save();
  wanted = true;
  screen.value!.focus();
  // In place of this video, so that Back still goes to the catalog
  router.replace({ params: { videoId: props.next!.languageAgnosticNaturalKey } });
}
function restart() {
  if (failed.value || broken.value) {
    playback.position = 0;
    onRetry();
  }
  else {
    seekTo(0);
    play();
  }
}
// A video that still loads says that it is paused
const paused = () => (media.value?.readyState ? media.value.paused : !wanted);
function togglePlay() {
  if (failed.value || broken.value) {
    onRetry();
  }
  else if (paused()) {
    play();
  }
  else {
    wanted = false;
    media.value?.pause();
  }
}

// Only the last of a series of presses reaches the video, because a TV needs a
// moment for each jump
const position = computed(() => target.value ?? playback.position);
function seekTo(seconds: number, delay = 0) {
  if (!duration.value) {
    return;
  }
  target.value = Math.min(Math.max(seconds, 0), Math.max(duration.value - 1, 0));
  clearTimeout(jump);
  jump = setTimeout(() => {
    if (media.value) {
      playback.position = target.value!;
      media.value.currentTime = target.value!;
    }
    target.value = undefined;
  }, delay);
}
let repeats = 0;
function seekByKey(event: KeyboardEvent, back: boolean) {
  repeats = event.repeat ? repeats + 1 : 0;
  seekTo(position.value + (back ? -1 : 1) * seekStep(repeats), 400);
}
function onClickBar({ clientX }: MouseEvent) {
  const { left, width } = bar.value!.getBoundingClientRect();
  seekTo((clientX - left) / width * duration.value);
}

// Written here and not by the browser, which would put them behind the controls
const track = useTemplateRef('track');
const lines = ref('');
watch(track, element => {
  lines.value = '';
  if (element) {
    element.track.mode = 'hidden';
  }
}, { flush: 'post' });
function showLines(event: Event) {
  lines.value = [...(event.target as HTMLTrackElement).track.activeCues ?? []]
    .map(cue => (cue as VTTCue).getCueAsHTML().textContent)
    .join('\n');
}

const speed = ref('1');
const speeds = ['0.75', '1', '1.25', '1.5', '2'];
const menu = ref<string>();
function onSelectLanguage(item: TvMenuItem, value: string) {
  item.onSelect(value);
  if (subtitlesFailed.value) {
    retrySubtitles();
  }
}
const menuItems = computed<TvMenuItem[]>(() => [
  ...languageItems(availableLanguages.value, audioLanguage.value?.locale, subtitleLanguage.value?.locale)
    .map(item => ({ ...item, onSelect: (value: string) => onSelectLanguage(item, value) })),
  {
    key: 'quality',
    icon: mdiQualityHigh,
    title: languageStore.t('lblQuality'),
    value: file.value?.label,
    options: files.value.map(({ label }) => ({ value: label, title: label })),
    onSelect: value => {
      quality.value = value;
    },
  },
  {
    key: 'speed',
    icon: mdiSpeedometer,
    title: languageStore.t('lblSpeed'),
    value: speed.value,
    options: speeds.map(value => ({ value, title: value === '1' ? languageStore.t('lblPlaybackRateNormal') : `${value}×` })),
    onSelect: value => {
      speed.value = value;
      if (media.value) {
        media.value.playbackRate = Number(value);
      }
    },
  },
]);

// The controls stay while the video is paused or a menu is open
const shown = ref(true);
let hiding: ReturnType<typeof setTimeout>;
function hide() {
  shown.value = false;
  screen.value?.focus();
}
function wake() {
  shown.value = true;
  clearTimeout(hiding);
  hiding = setTimeout(() => {
    if (playing.value && menu.value === undefined) {
      hide();
    }
  }, 4000);
}
// The browser also reports a move when the controls hide under a pointer that stands still
let pointer = '';
function onMove({ screenX, screenY }: MouseEvent) {
  const now = `${screenX} ${screenY}`;
  if (now !== pointer) {
    pointer = now;
    wake();
  }
}
let menuClosed = 0;
watch(menu, now => {
  wake();
  if (now === undefined) {
    menuClosed = Date.now();
    if (media.value?.ended) {
      const finishIfEnded = () => media.value?.ended && finish();
      // Closed by Back, the step in the history was made already
      if (history.state?.dialog) {
        afterNavigation(router, finishIfEnded);
      }
      else {
        finishIfEnded();
      }
    }
  }
});

function onClick(event: MouseEvent) {
  fillScreen();
  wake();
  if (!(event.target as HTMLElement).closest('.tv-controls__bar, .tv-next, .v-alert')) {
    togglePlay();
  }
}

function onKeydown(event: KeyboardEvent) {
  const { key } = event;
  const asked = mediaKey(event);
  const wasShown = shown.value;
  fillScreen();
  wake();
  if (event.repeat && (key === 'Enter' || key === ' ' || asked === 'toggle')) {
    event.preventDefault();
    return;
  }
  if (isBackKey(event) || asked === 'stop') {
    close();
  }
  else if (finished.value) {
    if (asked === 'play' || asked === 'toggle') {
      playNext();
    }
    else if (!moveFocus(event, screen.value!)) {
      return;
    }
  }
  else if (asked === 'rewind' || asked === 'forward') {
    seekByKey(event, asked === 'rewind');
  }
  else if (asked) {
    if (asked === 'toggle' || (asked === 'play') === (paused() || failed.value || broken.value)) {
      togglePlay();
    }
  }
  else if (event.target === screen.value || !wasShown || event.target === bar.value) {
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      seekByKey(event, key === 'ArrowLeft');
      bar.value!.focus();
    }
    else if (key === 'Enter' || key === ' ') {
      togglePlay();
    }
    else if (key === 'ArrowUp' && wasShown && playing.value) {
      hide();
    }
    else if (key === 'ArrowUp' || key === 'ArrowDown') {
      // The first press only shows the controls
      if (event.target === screen.value) {
        bar.value!.focus();
      }
      else if (key === 'ArrowDown') {
        screen.value!.querySelector<HTMLElement>('.tv-controls__buttons button')!.focus();
      }
    }
    else {
      return;
    }
  }
  else if (!moveFocus(event, screen.value!)) {
    return;
  }
  event.preventDefault();
}

// The whole page fills the screen, because a menu is outside the player
function fillScreen() {
  if (!document.fullscreenElement) {
    // Refused without a recent key or click
    document.documentElement.requestFullscreen?.().then(() => {
      if (!open.value) {
        leaveScreen();
      }
    }, () => {});
  }
}
function leaveScreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  }
}
watch(open, isOpen => {
  menu.value = undefined;
  wanted = true;
  if (isOpen) {
    finished.value = false;
    wake();
    fillScreen();
    nextTick(() => screen.value?.focus());
  }
  else {
    save();
    leaveScreen();
  }
}, { immediate: true });
// Back on a remote may only end the full screen, or also go back in the history,
// which does what is needed by itself
function onFullscreenChange() {
  if (!document.fullscreenElement && open.value) {
    const hadMenu = () => menu.value !== undefined || Date.now() - menuClosed < 600;
    const hadMenuBefore = hadMenu();
    setTimeout(() => {
      if (hadMenuBefore || hadMenu()) {
        menu.value = undefined;
      }
      else {
        close();
      }
    }, 300);
  }
}
function onVisibilityChange() {
  if (document.hidden && open.value) {
    save();
  }
}
onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  clearTimeout(hiding);
  clearTimeout(jump);
  leaveScreen();
});
</script>

<style scoped>
.tv-screen {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: #000;
  color: #fff;
  outline: none;
}
.tv-screen--idle {
  cursor: none;
}
.tv-screen video {
  display: block;
  width: 100%;
  height: 100%;
}
.tv-screen__center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.tv-subtitles {
  position: absolute;
  right: 10vw;
  bottom: 6vh;
  left: 10vw;
  font-size: 2.1rem;
  line-height: 1.45;
  text-align: center;
  transition: bottom 0.2s;
  white-space: pre-line;
}
.tv-screen:not(.tv-screen--idle) .tv-subtitles {
  bottom: 27vh;
}
.tv-subtitles span {
  padding: 0.1em 0.4em;
  background: rgba(0, 0, 0, 0.75);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
.tv-controls {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 5vh 4vw;
  background: linear-gradient(rgba(0, 0, 0, 0.7), transparent 25%, transparent 60%, rgba(0, 0, 0, 0.85));
  transition: opacity 0.2s;
}
.tv-screen--idle .tv-controls {
  opacity: 0;
  pointer-events: none;
}
.tv-controls__title {
  font-size: 1.8rem;
  line-height: 1.2;
}
.tv-controls__times {
  display: flex;
  justify-content: space-between;
  font-size: 1.1rem;
}
.tv-seek {
  position: relative;
  height: 0.6rem;
  margin: 0.6rem 0 1.4rem;
  border-radius: 0.3rem;
  background: rgba(255, 255, 255, 0.3);
}
/* Easier to hit with a pointer */
.tv-seek::before {
  position: absolute;
  top: -1.2rem;
  right: 0;
  bottom: -1.2rem;
  left: 0;
  content: '';
}
.tv-seek__done {
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
}
.tv-seek:focus .tv-seek__done {
  background: #fff;
}
.tv-controls__buttons {
  display: flex;
  gap: 1rem;
  align-items: center;
}
.tv-controls__end {
  margin-left: auto;
}
</style>
