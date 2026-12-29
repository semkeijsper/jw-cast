<template>
  <div class="tv-page">
    <div class="tv-bar">
      <span class="tv-bar__name">JW Cast</span>
      <SearchDialog />
      <TvSettings />
    </div>

    <div v-if="failed || isEmpty" class="tv-message">
      <LoadFailed v-if="failed" @retry="retry" />
      <p v-else>{{ languageStore.t('MsgNoContent') }}</p>
    </div>

    <TvHome v-model:row="row" :categories="categories" />

    <div v-if="isLoading" class="tv-loading d-flex align-center justify-center">
      <v-progress-circular indeterminate size="72" />
    </div>

    <TvPlayer :next="next" @closed="onClosed" />
  </div>
</template>

<script setup lang="ts">
// One page for every language and video, as in the normal mode
definePageMeta({ key: 'tv' });

const languageStore = useLanguageStore();
const route = useRoute();
const { categories: mainRows, isEmpty, ...main } = useCatalog();
const { categories: moreRows, ...more } = useCatalog(tvRows);
const catalog = computed(() => (mainRows.value.length > 0 ? [...mainRows.value, ...moreRows.value] : []));

// Waits for the row at the top, which would push the others down
const { row: resume, retry: retryResume } = useResumeRow();
const categories = computed(() =>
  (resume.value === undefined ? [] : [resume.value, ...catalog.value].filter(category => !!category)));

const failed = computed(() => main.failed.value || more.failed.value);
const isLoading = computed(() => main.isLoading.value || (resume.value === undefined && !failed.value));
function retry() {
  main.retry();
  more.retry();
  retryResume();
}

const row = ref<string>();
const next = computed(() => nextVideo(catalog.value, String(route.params.videoId), row.value));

const topDialog = () => [...document.querySelectorAll('.v-dialog.v-overlay--active')].at(-1);

const isSamsung = /tizen/i.test(navigator.userAgent);
if (isSamsung) {
  // The keyboard on the screen may need a real click on the field
  useSamsungRemote(() => !!topDialog()?.matches('.search'));
}
useHead({ htmlAttrs: { class: isSamsung ? 'tv tv--samsung' : 'tv' } });

// Something always has the focus, so that the first press on the remote does something
function focusFirst() {
  if (!route.params.videoId && document.activeElement === document.body) {
    document.querySelector<HTMLElement>('.tv-home .video-card')?.focus();
  }
}
// The last video can be another one than was opened, and a finished one leaves its row
function onClosed(lank: string) {
  const isLast = (element?: Element | null) => !!element?.getAttribute('href')?.endsWith(`/${lank}`);
  if (!isLast(document.activeElement) && !topDialog()) {
    // The same video can be in another row too
    const cards = [...document.querySelectorAll<HTMLElement>('.tv-home .video-card')].filter(card => isLast(card));
    const inRow = cards.find(card => card.closest<HTMLElement>('.tv-row')!.dataset.key === row.value);
    (inRow ?? cards[0])?.focus();
  }
  focusFirst();
}
watch(categories, focusFirst, { flush: 'post' });
onMounted(focusFirst);

// Before Vuetify, which opens a list when an arrow key passes it. The player
// has keys of its own
function onKeydown(event: KeyboardEvent) {
  const dialog = topDialog();
  // Vuetify closes on Escape alone, and Back of a TV is another key
  if (dialog && isBackKey(event) && event.key !== 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    event.target!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return;
  }
  const scope = dialog ?? document.querySelector('.tv-page')!;
  const { key, target } = event;
  // The keyboard of a TV covers the results for as long as the field has the focus
  const typed = key === 'Enter' && !!dialog?.matches('.search') && (target as HTMLElement).matches('input');
  if (!dialog?.matches('.tv-player') && moveFocus({ key: typed ? 'ArrowDown' : key, target }, scope)) {
    event.preventDefault();
    event.stopPropagation();
  }
}
onMounted(() => window.addEventListener('keydown', onKeydown, { capture: true }));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, { capture: true }));
</script>

<style>
/* Everything grows along with the screen, seen from the couch */
.tv {
  overflow: hidden;
  font-size: max(10px, 1.15vw);
}
.tv--samsung:not(.tv--edge),
.tv--samsung:not(.tv--edge) * {
  cursor: none !important;
}
.tv--samsung .search,
.tv--samsung .search * {
  cursor: auto !important;
}
/* It holds a text field, so the keyboard of a TV would open on the way to the results */
.tv .search .v-select {
  display: none;
}
.tv ::-webkit-scrollbar {
  display: none;
}
.tv .v-btn {
  height: 2.8rem;
  font-size: 1rem;
}
.tv .v-btn--icon {
  width: 2.8rem;
}
.tv :focus:not(input):not([tabindex='-1']) {
  outline: 4px solid #fff;
  outline-offset: 2px;
}
.tv .search > .v-overlay__content {
  width: 92vw !important;
  max-width: none !important;
}
.tv .search input {
  font-size: 1.2rem;
}
.tv-page {
  height: 100vh;
}
.tv-bar {
  position: absolute;
  top: 4vh;
  right: 4vw;
  left: 4vw;
  z-index: 1;
  display: flex;
  gap: 1rem;
  align-items: center;
}
.tv-bar__name {
  margin-right: 1rem;
  font-size: 1.5rem;
  font-weight: 500;
}
.tv-message {
  position: absolute;
  top: 34vh;
  right: 50vw;
  left: 4vw;
  z-index: 1;
  background: rgb(var(--v-theme-background));
}
.tv-loading {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  pointer-events: none;
}
</style>
