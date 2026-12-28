<template>
  <v-slide-y-reverse-transition>
    <v-card
      v-if="cast || isConnected"
      ref="bar"
      class="cast-bar px-4 py-2"
      :class="{ 'cast-bar-desktop': mdAndUp }"
      elevation="5"
      @touchcancel="onTouchCancel"
    >
      <div class="d-flex align-center">
        <v-progress-circular
          v-if="cast?.loading"
          color="primary"
          indeterminate
          size="16"
          width="2"
        />

        <v-icon v-else color="primary" :icon="mdiCastConnected" size="small" />

        <div class="mx-2 text-truncate text-body-medium">
          <span v-if="cast" class="font-weight-medium">{{ cast.title }} · </span>{{ castDeviceName }}
        </div>

        <v-spacer />

        <v-btn
          :aria-label="languageStore.t('lblDisconnectCast')"
          density="comfortable"
          :icon="mdiCastOff"
          size="small"
          @click="stopCasting"
        />
      </div>

      <template v-if="cast">
        <div class="seek-row d-flex align-center">
          <v-progress-linear v-if="cast.loading" color="primary" indeterminate rounded />

          <template v-else>
            <span class="time-label text-body-small text-medium-emphasis">{{ formatTime(time) }}</span>

            <v-slider
              class="mx-3"
              :disabled="!cast.duration"
              :max="cast.duration || 1"
              :model-value="time"
              :name="languageStore.t('lblProgressBar')"
              :step="1"
              @end="onDragEnd"
              @start="dragging = true"
              @update:model-value="seek"
            />

            <span class="time-label text-body-small text-medium-emphasis">{{ formatTime(cast.duration) }}</span>
          </template>
        </div>

        <div class="d-flex align-center">
          <v-btn
            aria-label="−10 s"
            density="comfortable"
            :disabled="!cast.duration"
            :icon="mdiRewind10"
            @click="seek(time - 10)"
          />

          <v-btn
            :aria-label="languageStore.t(cast.paused ? 'btnPlay' : 'btnPause')"
            density="comfortable"
            :disabled="cast.loading"
            :icon="cast.paused ? mdiPlay : mdiPause"
            @click="togglePlay"
          />

          <v-btn
            aria-label="+10 s"
            density="comfortable"
            :disabled="!cast.duration"
            :icon="mdiFastForward10"
            @click="seek(time + 10)"
          />

          <v-btn
            v-if="cast.captions !== null"
            :aria-label="languageStore.t(cast.captions ? 'btnDisableSubtitles' : 'btnEnableSubtitles')"
            :color="cast.captions ? 'primary' : undefined"
            density="comfortable"
            :icon="cast.captions ? mdiClosedCaption : mdiClosedCaptionOutline"
            @click="toggleCaptions"
          />

          <v-spacer />

          <v-btn
            :aria-label="languageStore.t(isMuted ? 'btnUnmute' : 'btnMute')"
            density="comfortable"
            :icon="isMuted ? mdiVolumeOff : mdiVolumeHigh"
            size="small"
            @click="toggleMute"
          />

          <v-slider
            class="volume-slider flex-grow-0 ml-1"
            :max="1"
            :model-value="isMuted ? 0 : volumeLevel"
            :name="languageStore.t('lblVolumeLevel')"
            :step="0.05"
            @update:model-value="setVolume"
          />
        </div>
      </template>
    </v-card>
  </v-slide-y-reverse-transition>
</template>

<script setup lang="ts">
import { mdiCastConnected, mdiCastOff, mdiClosedCaption, mdiClosedCaptionOutline, mdiFastForward10, mdiPause, mdiPlay, mdiRewind10, mdiVolumeHigh, mdiVolumeOff } from '@mdi/js';

const { mdAndUp } = useDisplay();
const languageStore = useLanguageStore();
const playback = usePlaybackStore();
const {
  isConnected,
  isMuted,
  volumeLevel,
  castDeviceName,
  togglePlay,
  toggleMute,
  setVolume,
  seekTo,
  toggleCaptions,
  stopCasting,
} = useCast();

const cast = computed(() => playback.cast);

// The page and the dialogs end above the bar
const bar = useTemplateRef('bar');
watch([() => !!cast.value, isConnected, mdAndUp], () => {
  document.documentElement.style.setProperty('--cast-bar', `${bar.value?.$el.offsetHeight ?? 0}px`);
}, { flush: 'post' });

// Dragging, a held key and quick taps end in one jump, not in one for each step
const target = ref<number | null>(null);
const time = computed(() => target.value ?? cast.value?.position ?? 0);
const dragging = ref(false);
let timer: ReturnType<typeof setTimeout>;
function seek(seconds: number) {
  const to = Math.min(Math.max(seconds, 0), cast.value?.duration ?? 0);
  target.value = to;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!dragging.value) {
      target.value = null;
      seekTo(to);
    }
  }, 300);
}
function onDragEnd(seconds: number) {
  dragging.value = false;
  seek(seconds);
}
// When the phone takes a touch over, Vuetify sees no end and takes every later swipe for the drag
function onTouchCancel(event: TouchEvent) {
  event.target?.dispatchEvent(new TouchEvent('touchend', { changedTouches: [...event.changedTouches] }));
}
// The slider can go away during a drag, and then never reports the end of it
watch(() => !cast.value || cast.value.loading, () => {
  clearTimeout(timer);
  dragging.value = false;
  target.value = null;
});
</script>

<style scoped>
.cast-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 10000;
  border-radius: 0;
  border-top: thin solid rgba(var(--v-theme-on-surface), 0.12);
}

.cast-bar-desktop {
  left: 50%;
  right: auto;
  transform: translateX(-50%);
  bottom: 16px;
  width: 600px;
  max-width: calc(100vw - 32px);
  border-radius: 8px;
  border-top: none;
}

.seek-row {
  min-height: 32px;
}

.time-label {
  min-width: 40px;
  text-align: center;
  user-select: none;
}

.volume-slider {
  width: 96px;
}
</style>
