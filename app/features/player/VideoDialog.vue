<template>
  <v-dialog
    v-model="dialog"
    :fullscreen="smAndDown"
    :max-width="uiStore.transcriptPanel && !smAndDown ? '1240px' : '900px'"
    transition="dialog-bottom-transition"
  >
    <v-card v-if="uiStore.selectedVideo">
      <v-toolbar v-if="!(uiStore.transcriptExpanded && transcriptMobileOpen)" density="compact">
        <v-toolbar-title class="dialog-title">
          {{ `${uiStore.selectedVideo.title} (${uiStore.selectedVideo.durationFormattedHHMM})` }}
        </v-toolbar-title>

        <template #append>
          <VideoDownloadMenu :subtitle-url="subtitleUrl" :video-media="videoMedia" />

          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <!-- Loading state -->
      <v-responsive v-if="loading || !videoMedia" :aspect-ratio="16 / 9" class="player-frame">
        <div class="fill-height d-flex align-center justify-center">
          <v-progress-circular color="primary" indeterminate size="48" />
        </div>
      </v-responsive>

      <!-- Player -->
      <template v-else>
        <div
          class="player-row"
          :class="{
            'player-row--split': uiStore.transcriptPanel && !smAndDown,
            'player-row--hidden': uiStore.transcriptExpanded && transcriptMobileOpen,
          }"
        >
          <v-responsive :aspect-ratio="16 / 9" class="player-frame">
            <!-- A connected TV is where videos play: the local player makes
                 way for a placeholder, and CastBar has the controls -->
            <div v-if="!onTv" ref="playerHost" class="player-host" />

            <v-img
              v-else
              class="cast-placeholder"
              cover
              height="100%"
              :src="videoPoster"
            >
              <div class="cast-placeholder-overlay d-flex flex-column align-center justify-center">
                <v-progress-circular v-if="cast?.loading" indeterminate size="48" />

                <template v-else>
                  <v-icon v-if="cast" :icon="mdiCastConnected" size="56" />

                  <v-btn
                    v-else
                    :aria-label="languageStore.t('btnPlay')"
                    color="primary"
                    :disabled="!bestFile(videoMedia)"
                    :icon="mdiPlay"
                    :loading="subtitleLoading"
                    size="x-large"
                    variant="elevated"
                    @click="onPlayOnTv"
                  />

                  <span v-if="castDeviceName" class="mt-2 text-body-large">{{ castDeviceName }}</span>
                </template>
              </div>
            </v-img>
          </v-responsive>

          <TranscriptPanel
            v-if="uiStore.transcriptPanel && !smAndDown"
            class="transcript-side"
            :current-time="transcriptTime"
            :vtt-url="subtitleUrl"
            @seek="onSeekTranscript"
          />
        </div>

        <TranscriptPanel
          v-if="transcriptMobileOpen"
          class="transcript-below"
          closable
          :current-time="transcriptTime"
          expandable
          :vtt-url="subtitleUrl"
          @seek="onSeekTranscript"
        />
      </template>

      <v-card-text v-if="!transcriptMobileOpen" class="px-3 pb-3 pt-0">
        <v-container class="px-3 pb-3 pt-1">
          <v-row :no-gutters="xs">
            <v-col cols="12" sm="6">
              <LanguageSelect
                v-model="videoLanguage"
                class="mt-4"
                :icon="mdiVolumeHigh"
                :items="availableLanguages"
                :label="languageStore.t('ttlAudio')"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <LanguageSelect
                v-model="subtitleLanguage"
                class="mt-4"
                :icon="mdiSubtitles"
                :items="availableLanguages"
                :label="languageStore.t('hdgSubtitles')"
                :loading="subtitleLoading"
                :message="subtitleFallbackHint"
              />
            </v-col>
          </v-row>
        </v-container>

        <v-card-actions>
          <CastButton
            :loading="loading || subtitleLoading"
            :subtitle-url="subtitleUrl"
            :video-media="videoMedia"
          />

          <v-spacer />

          <TranscriptButton
            v-if="!landscapeMobile"
            :loading="subtitleLoading"
            :subtitle-url="subtitleUrl"
          />
        </v-card-actions>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiCastConnected, mdiClose, mdiPlay, mdiSubtitles, mdiVolumeHigh } from '@mdi/js';

const languageStore = useLanguageStore();
const uiStore = useUiStore();
const { xs, smAndDown } = useDisplay();

const landscape = ref(false);
let landscapeQuery: MediaQueryList | null = null;
function onLandscapeChange(e: MediaQueryListEvent | MediaQueryList) {
  landscape.value = e.matches;
}
onMounted(() => {
  landscapeQuery = window.matchMedia('(orientation: landscape)');
  onLandscapeChange(landscapeQuery);
  landscapeQuery.addEventListener('change', onLandscapeChange);
});
onBeforeUnmount(() => landscapeQuery?.removeEventListener('change', onLandscapeChange));

const landscapeMobile = computed(() => smAndDown.value && landscape.value);
// Mobile transcript is only shown in portrait; landscape on a phone has no
// vertical room for a stacked panel, so it is hidden there
const transcriptMobileOpen = computed(
  () => uiStore.transcriptPanel && smAndDown.value && !landscape.value,
);

const playback = usePlaybackStore();
const { castDeviceName, isConnected, castMedia, seekTo: castSeekTo } = useCast();

const playerHost = ref<HTMLElement | null>(null);

const {
  loading,
  subtitleLoading,
  videoMedia,
  captionUrl,
  subtitleUrl,
  availableLanguages,
  resolvedVideoLanguage,
  resolvedSubtitleLanguage,
  subtitleUnavailable,
} = useMediaItems();

// The cast session is global (one device). This dialog follows its playback
// only while it plays the video shown here.
const cast = computed(() =>
  playback.cast?.videoKey === uiStore.selectedVideo?.languageAgnosticNaturalKey ? playback.cast : null,
);
// A session that turns up while a video plays here (a rejoin, a cast from
// another tab) does not take that video away
const keepLocal = ref(false);
watch(isConnected, connected => {
  const video = playerHost.value?.querySelector('video');
  keepLocal.value = connected && !!video && !video.paused;
});
const onTv = computed(() => !!cast.value || (isConnected.value && !keepLocal.value));

function onPlayOnTv() {
  const file = bestFile(videoMedia.value);
  if (file && uiStore.selectedVideo) {
    castMedia(file.progressiveDownloadURL, uiStore.selectedVideo, subtitleUrl.value);
  }
}
const transcriptTime = computed(() => cast.value?.position ?? playback.position);

function onSeekTranscript(seconds: number) {
  if (cast.value) {
    castSeekTo(seconds);
  }
  else if (onTv.value) {
    // Nothing plays yet; the play button casts from here
    playback.position = seconds;
  }
  else {
    playerSeekTo(seconds);
  }
}

const dialog = computed({
  get: () => uiStore.videoDialog,
  set: v => uiStore.setVideoDialog(v),
});

// The pickers show the language resolved against this video, so the field
// always has a matching item; an explicit pick still updates the preference
const videoLanguage = computed({
  get: () => resolvedVideoLanguage.value.locale,
  set: (v: string) => {
    if (!v) {
      return;
    }
    languageStore.setVideoLanguage(v);
  },
});

const subtitleLanguage = computed({
  get: () => resolvedSubtitleLanguage.value.locale,
  set: (v: string) => {
    if (!v) {
      return;
    }
    languageStore.setSubtitleLanguage(v);
  },
});

// Names the language that was asked for, since the picker now shows the fallback
const subtitleFallbackHint = computed(() =>
  subtitleUnavailable.value
    ? `${languageStore.subtitleLanguageInfo.name} — ${languageStore.t('MsgNoContent')}`
    : undefined,
);

const videoPoster = computed(
  () => (uiStore.selectedVideo ?? videoMedia.value)?.images.wss.lg,
);

const { seekTo: playerSeekTo } = usePlyrPlayer(playerHost, {
  media: computed(() => (dialog.value && !onTv.value ? videoMedia.value : null)),
  captionUrl,
  subtitleUrl,
  poster: videoPoster,
  videoLanguage: resolvedVideoLanguage,
  subtitleLanguage: resolvedSubtitleLanguage,
});

// When the cast of this video ends, the local player takes over where the
// receiver was. `playback.cast` still being set means the dialog merely moved
// on to another video.
watch(cast, (now, was) => {
  if (now) {
    keepLocal.value = false;
  }
  if (was && !now && !playback.cast) {
    const finished = was.duration > 0 && was.position >= was.duration - 3;
    playback.position = finished ? 0 : was.position;
  }
});

watch(() => uiStore.selectedVideo?.languageAgnosticNaturalKey, () => {
  uiStore.setTranscriptPanel(false);
  playback.position = 0;
  keepLocal.value = false;
});

watch(dialog, open => {
  if (!open) {
    uiStore.setTranscriptPanel(false);
  }
});
</script>

<style>
.dialog-title {
  word-break: normal;
  user-select: none;
}
.player-host {
  height: 100%;
}
.player-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cast-placeholder {
  height: 100%;
}
.cast-placeholder-overlay {
  height: 100%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
}
/* v-responsive defaults to flex: 1 0 auto; inside the fullscreen dialog's
   flex-column card it grows past its 16:9 sizer on tall mobile viewports,
   which makes the covered video look stretched. */
.player-frame {
  flex-grow: 0;
}
.player-row {
  --transcript-width: 340px;
  position: relative;
  flex-grow: 0;
}
.player-row--split .player-frame {
  width: calc(100% - var(--transcript-width));
}
.transcript-side {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: var(--transcript-width);
}
.transcript-below {
  flex-grow: 1;
  min-height: 0;
}
.player-row--hidden {
  display: none;
}
.plyr {
  height: 100%;
  --plyr-font-size-xlarge: 36px;
  --plyr-font-size-large: 22px;
}
.plyr__poster {
  background-size: cover !important;
}
.plyr__control--transcript[aria-pressed='true'] {
  background: var(--plyr-video-control-background-hover, var(--plyr-color-main, #00b3ff));
  color: #fff;
}
@media (max-width: 959.98px) {
  /* smAndDown — hide if a resize crossed the breakpoint after injection */
  .plyr__control--transcript {
    display: none;
  }
}

/* .player-row is Plyr's fullscreen container (desktop), so Plyr's own
   .plyr:fullscreen sizing never applies; replicate the essentials. Cover both
   native fullscreen and Plyr's class-based fallback. */
.player-row:fullscreen,
.player-row.plyr--fullscreen-fallback {
  background: #000;
}
.player-row:fullscreen .player-frame,
.player-row.plyr--fullscreen-fallback .player-frame {
  width: 100%;
  height: 100%;
  max-height: 100%;
}
.player-row:fullscreen.player-row--split .player-frame,
.player-row.plyr--fullscreen-fallback.player-row--split .player-frame {
  width: calc(100% - var(--transcript-width));
}
.player-row:fullscreen .player-frame .v-responsive__sizer,
.player-row.plyr--fullscreen-fallback .player-frame .v-responsive__sizer {
  /* Inline padding-bottom from :aspect-ratio would letterbox at viewport height */
  padding-bottom: 0 !important;
}
.player-row:fullscreen .player-frame video,
.player-row.plyr--fullscreen-fallback .player-frame video {
  /* Inline object-fit: cover would crop on non-16:9 viewports */
  object-fit: contain !important;
}
.player-row:fullscreen .plyr__poster,
.player-row.plyr--fullscreen-fallback .plyr__poster {
  /* Match the video's object-fit: contain so the poster stays 16:9 */
  background-size: contain !important;
}
.player-row:fullscreen .transcript-side,
.player-row.plyr--fullscreen-fallback .transcript-side {
  /* Panel has no background of its own; without this it sits on black */
  background: rgb(var(--v-theme-surface));
}
</style>
