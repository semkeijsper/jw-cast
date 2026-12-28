<template>
  <div class="transcript-panel d-flex flex-column" :class="{ 'transcript-panel--expanded': expanded && smAndDown }">
    <div class="panel-header d-flex align-center ga-1 pa-2">
      <v-text-field
        v-model="query"
        clearable
        :placeholder="languageStore.t('lnkSearch')"
        :prepend-inner-icon="mdiMagnify"
        :suffix="matcher ? `${shownCues.length} / ${cues.length}` : undefined"
        @keydown.esc="onEscape"
      />

      <v-btn :aria-label="languageStore.t('copy')" density="comfortable" icon @click="onCopy">
        <v-icon :color="copied ? 'success' : undefined" :icon="copied ? mdiCheck : mdiContentCopy" />
      </v-btn>

      <template v-if="smAndDown">
        <v-btn
          :aria-label="languageStore.t(expanded ? 'btnDisableFullScreen' : 'btnEnableFullScreen')"
          density="comfortable"
          :icon="expanded ? mdiArrowCollapseDown : mdiArrowExpandUp"
          @click="expanded = !expanded"
        />

        <v-btn :aria-label="languageStore.t('btnClose')" density="comfortable" :icon="mdiClose" @click="emit('close')" />
      </template>
    </div>

    <div v-if="shownCues.length === 0" class="d-flex flex-grow-1 align-center justify-center pa-4">
      <v-progress-circular v-if="status === 'pending'" color="primary" indeterminate />
      <LoadFailed v-else-if="error" @retry="refresh()" />
      <span v-else class="text-center text-medium-emphasis">{{ languageStore.t(cues.length > 0 ? 'noSearchResultsText' : 'MsgNoContent') }}</span>
    </div>

    <div
      v-else
      ref="list"
      class="cue-list flex-grow-1"
      @keyup.down.tab.up="following = false"
      @pointerdown.self="following = false"
      @touchmove="following = false"
      @wheel="following = false"
    >
      <!-- Not a <button>, which would keep its text from being selected -->
      <div
        v-for="(cue, index) in shownCues"
        :key="index"
        v-memo="[cue, matcher, cue === activeCue]"
        class="cue d-flex"
        :class="{ 'cue--active': cue === activeCue }"
        role="button"
        tabindex="0"
        @click="isSelecting() || onSelectCue(cue)"
        @keydown.enter.space.prevent="onSelectCue(cue)"
      >
        <!-- A click here leaves selected words as they are -->
        <span class="cue-time" @click.stop="onSelectCue(cue)">{{ formatTime(cue.start) }}</span>

        <span class="flex-grow-1" dir="auto">
          <template v-for="(part, i) in matcher ? cue.text.split(matcher) : [cue.text]" :key="i">
            <mark v-if="i % 2">{{ part }}</mark>
            <template v-else>{{ part }}</template>
          </template>
        </span>
      </div>
    </div>

    <v-fade-transition>
      <v-btn
        v-if="!following && !matcher && activeCue"
        :aria-label="languageStore.t('lblNowPlaying')"
        class="resume-btn"
        color="primary"
        :icon="mdiCrosshairsGps"
        size="small"
        variant="elevated"
        @click="follow"
      />
    </v-fade-transition>
  </div>
</template>

<script setup lang="ts">
import type { Cue } from '~/features/player/vtt';
import { mdiArrowCollapseDown, mdiArrowExpandUp, mdiCheck, mdiClose, mdiContentCopy, mdiCrosshairsGps, mdiMagnify } from '@mdi/js';

const props = defineProps<{
  vttUrl: string | null;
  currentTime: number;
}>();

const emit = defineEmits<{
  seek: [seconds: number];
  close: [];
}>();

const { smAndDown } = useDisplay();
const languageStore = useLanguageStore();

const { data: cues, status, error, refresh } = useAsyncData(
  () => `cues/${props.vttUrl}`,
  async() => (props.vttUrl ? parseVtt(await $fetch<string>(props.vttUrl, { responseType: 'text' })) : []),
  { default: (): Cue[] => [] },
);
const activeCue = computed(() => cues.value.findLast(cue => cue.start <= props.currentTime));

const query = ref<string | null>('');
// Its group makes split() keep the matches, at the odd indexes
const matcher = computed(() => {
  const text = query.value?.trim()
    .replace(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`)
    // A keyboard has the first, and most subtitles the second
    .replace(/['’]/g, '[\'’]');
  return text ? new RegExp(`(${text})`, 'i') : null;
});
const shownCues = computed(() => cues.value.filter(cue => !matcher.value || matcher.value.test(cue.text)));

/** On a phone, over the whole dialog */
const expanded = ref(false);

// The list keeps the cue that plays in the middle, until somebody scrolls it
const following = ref(true);
const list = useTemplateRef('list');
function follow() {
  getSelection()?.removeAllRanges();
  following.value = true;
}

/** Words in the list are selected, to copy them */
function isSelecting() {
  const selection = getSelection();
  return selection?.type === 'Range' && list.value!.contains(selection.anchorNode);
}

watch([activeCue, following, matcher, expanded], () => {
  const cue = list.value?.querySelector<HTMLElement>('.cue--active');
  if (!cue || !following.value || matcher.value) {
    return;
  }
  if (isSelecting()) {
    following.value = false;
    return;
  }
  const { clientHeight, scrollTop } = list.value!;
  const top = cue.offsetTop - (clientHeight - cue.clientHeight) / 2;
  list.value!.scrollTo({ top, behavior: Math.abs(top - scrollTop) < clientHeight ? 'smooth' : 'auto' });
}, { flush: 'post' });

watch(cues, () => {
  following.value = true;
  query.value = '';
});

function onSelectCue(cue: Cue) {
  follow();
  query.value = '';
  emit('seek', cue.start);
}

const copied = ref(false);
async function onCopy() {
  // Sentences run on over several cues
  const text = cues.value.map(cue => cue.text).join('\n').replace(/\.\.\.\n|\. \. \.\n|([^.])\n/g, '$1 ');
  try {
    await navigator.clipboard.writeText(text);
  }
  catch {
    // The browser does not allow it; without the check mark that shows
    return;
  }
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
}

// Clears a search first; without one, Escape closes the dialog
function onEscape(event: KeyboardEvent) {
  if (query.value) {
    query.value = '';
    event.stopPropagation();
  }
}
</script>

<style scoped>
.transcript-panel {
  position: relative;
}
.transcript-panel--expanded {
  position: absolute;
  top: 0;
  right: 0;
  bottom: var(--cast-bar, 0);
  left: 0;
  z-index: 1;
}
.panel-header {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.cue-list {
  position: relative;
  min-height: 0;
  /* So that the last lines can go above the button */
  padding-bottom: 60px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.cue {
  gap: 10px;
  padding: 6px 12px;
  font-size: 0.875rem;
}
.cue:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.cue--active {
  background: rgba(var(--v-theme-primary), 0.18);
}
.cue-time {
  flex-shrink: 0;
  padding-top: 2px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-primary));
  user-select: none;
}
mark {
  background: rgba(var(--v-theme-primary), 0.3);
  color: inherit;
}
.resume-btn {
  position: absolute;
  bottom: 12px;
  left: calc(50% - 20px);
}
</style>
