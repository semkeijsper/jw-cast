<template>
  <v-dialog
    :close-on-back="false"
    :fullscreen="smAndDown"
    :max-width="transcriptSide ? '1240px' : '900px'"
    :model-value="open"
    transition="dialog-bottom-transition"
    @update:model-value="close"
  >
    <v-card>
      <v-toolbar v-if="!transcriptFull" density="compact">
        <v-toolbar-title class="dialog-title">
          {{ video ? `${video.title} (${video.durationFormattedHHMM})` : '' }}
        </v-toolbar-title>

        <template #append>
          <VideoDownloadMenu :loading="loading" :subtitle-url="subtitleUrl" :video-media="videoMedia" />

          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="close" />
        </template>
      </v-toolbar>

      <v-responsive v-if="!videoMedia" :aspect-ratio="16 / 9" class="player-frame">
        <div class="fill-height d-flex align-center justify-center pa-4">
          <LoadFailed v-if="failed" @retry="retry" />
          <v-progress-circular v-else color="primary" indeterminate size="48" />
        </div>
      </v-responsive>

      <!-- Player -->
      <template v-else>
        <div
          class="player-row"
          :class="{
            'player-row--split': transcriptSide,
            'player-row--hidden': transcriptFull,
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
                    :loading="loading"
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
            v-if="transcriptSide"
            v-model="transcript"
            class="transcript-side"
            :current-time="transcriptTime"
            :vtt-url="subtitleUrl"
            @seek="onSeekTranscript"
          />
        </div>

        <TranscriptPanel
          v-if="transcriptBelow"
          v-model="transcript"
          class="transcript-below"
          closable
          :current-time="transcriptTime"
          expandable
          :vtt-url="subtitleUrl"
          @seek="onSeekTranscript"
        />
      </template>

      <v-card-text v-if="!transcriptBelow" class="px-3 pb-3 pt-0">
        <v-container class="px-3 pb-3 pt-1">
          <v-row :no-gutters="xs">
            <v-col cols="12" sm="6">
              <LanguageSelect
                class="mt-4"
                :icon="mdiVolumeHigh"
                :items="availableLanguages"
                :label="languageStore.t('ttlAudio')"
                :loading="audioLoading"
                :model-value="audioLanguage?.locale"
                @update:model-value="languageStore.videoLanguage = $event"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <LanguageSelect
                class="mt-4"
                :failed="subtitlesFailed"
                :icon="mdiSubtitles"
                :items="availableLanguages"
                :label="languageStore.t('hdgSubtitles')"
                :loading="subtitleLoading"
                :message="missingSubtitles && `${missingSubtitles.name} — ${languageStore.t('MsgNoContent')}`"
                :model-value="subtitleLanguage?.locale"
                @retry="retrySubtitles"
                @update:model-value="languageStore.subtitleLanguage = $event"
              />
            </v-col>
          </v-row>
        </v-container>

        <v-card-actions>
          <CastButton
            :loading="loading"
            :subtitle-url="subtitleUrl"
            :video="video"
            :video-media="videoMedia"
          />

          <v-spacer />

          <TranscriptButton
            v-if="!landscapeMobile"
            v-model="transcript"
            :loading="subtitleLoading"
            :subtitle-url="videoMedia && subtitleUrl"
          />
        </v-card-actions>
      </v-card-text>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="notFound">{{ languageStore.t('MsgNoContent') }}</v-snackbar>
</template>

<script setup lang="ts">
import type { TranscriptState } from '~/features/player/transcript';
import { mdiCastConnected, mdiClose, mdiPlay, mdiSubtitles, mdiVolumeHigh } from '@mdi/js';

const languageStore = useLanguageStore();
const route = useRoute();
const router = useRouter();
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

const transcript = ref<TranscriptState>('closed');
const transcriptSide = computed(() => transcript.value !== 'closed' && !smAndDown.value);
// Landscape on a phone has no vertical room for a stacked panel
const transcriptBelow = computed(() => transcript.value !== 'closed' && smAndDown.value && !landscape.value);
const transcriptFull = computed(() => transcript.value === 'expanded' && transcriptBelow.value);

const playback = usePlaybackStore();
const { castDeviceName, isConnected, castMedia, seekTo: castSeekTo } = useCast();

const playerHost = ref<HTMLElement | null>(null);

const {
  lank,
  video,
  isMissing,
  failed,
  retry,
  availableLanguages,
  audioLanguage,
  videoMedia,
  audioLoading,
  captionUrl,
  subtitleLanguage,
  missingSubtitles,
  subtitleUrl,
  subtitleLoading,
  subtitlesFailed,
  retrySubtitles,
} = useMediaItems();

// The files of the last language stay until those of the next one are in
const loading = computed(() => audioLoading.value || subtitleLoading.value);

const open = computed(() => !!route.params.videoId);
let closing = false;
function close() {
  // Going back takes a moment, in which a second Escape would leave the catalog too
  if (closing) {
    return;
  }
  closing = true;
  if (history.state.back) {
    router.back();
  }
  else {
    router.replace(`/${languageStore.siteLanguage}`);
  }
}
watch(open, () => {
  closing = false;
  transcript.value = 'closed';
});

const notFound = ref(false);
watch(() => open.value && isMissing.value, missing => {
  if (missing) {
    notFound.value = true;
    close();
  }
});

// The cast session is global (one device). This dialog follows its playback
// only while it plays the video shown here.
const cast = computed(() => (playback.cast?.videoKey === lank.value ? playback.cast : null));
// A session that turns up while a video plays here (a rejoin, a cast from
// another tab) does not take that video away
const keepLocal = ref(false);
watch(isConnected, connected => {
  const player = playerHost.value?.querySelector('video');
  keepLocal.value = connected && !!player && !player.paused;
});
const onTv = computed(() => !!cast.value || (isConnected.value && !keepLocal.value));

function onPlayOnTv() {
  const file = bestFile(videoMedia.value);
  if (file && video.value) {
    castMedia(file.progressiveDownloadURL, video.value, subtitleUrl.value);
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

const videoPoster = computed(() => video.value?.images.wss?.lg);

const { seekTo: playerSeekTo } = usePlyrPlayer(playerHost, {
  media: computed(() => (open.value && !onTv.value ? videoMedia.value : null)),
  captionUrl,
  subtitleUrl,
  poster: videoPoster,
  audioLanguage,
  subtitleLanguage,
  transcript,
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

watch(lank, () => {
  playback.position = 0;
  keepLocal.value = false;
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
