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

    <TvHome :categories="categories" />
    <TvPlayer />
  </div>
</template>

<script setup lang="ts">
// One page for every language and video, as in the normal mode
definePageMeta({ key: 'tv' });

const languageStore = useLanguageStore();
const route = useRoute();
const router = useRouter();
const { categories, isEmpty, failed, retry } = useCatalog();

const isSamsung = /tizen/i.test(navigator.userAgent);
if (isSamsung) {
  useSamsungRemote();
}
useHead({ htmlAttrs: { class: isSamsung ? 'tv tv--samsung' : 'tv' } });

// Something always has the focus, so that the first press on the remote does something
function focusFirst() {
  if (!route.params.videoId && document.activeElement === document.body) {
    document.querySelector<HTMLElement>('.tv-home .video-card')?.focus();
  }
}
watch(categories, focusFirst, { flush: 'post' });
onMounted(focusFirst);

// Before Vuetify, which opens a list when an arrow key passes it. The player
// has keys of its own
function onKeydown(event: KeyboardEvent) {
  const dialog = [...document.querySelectorAll('.v-dialog.v-overlay--active')].at(-1);
  const scope = dialog ?? document.querySelector('.tv-page')!;
  if (!dialog?.matches('.tv-player') && moveFocus(event, scope)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

// Back closes a menu, but it would leave the site when there is no page of ours
// below this one. Not before a press, because a browser skips such a page
function addPageBelow() {
  if (!history.state.back && !route.params.videoId) {
    router.push({ path: route.path, force: true });
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown, { capture: true });
  window.addEventListener('click', addPageBelow, { capture: true, once: true });
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, { capture: true });
  window.removeEventListener('click', addPageBelow, { capture: true });
});
</script>

<style>
/* Everything grows along with the screen, seen from the couch */
.tv {
  overflow: hidden;
  font-size: max(10px, 1.15vw);
}
.tv--samsung,
.tv--samsung * {
  cursor: none !important;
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
  top: 16vh;
  right: 4vw;
  left: 4vw;
  z-index: 1;
}
</style>
