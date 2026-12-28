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
const { categories, isEmpty, failed, retry } = useCatalog();

useHead({ htmlAttrs: { class: 'tv' } });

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
onMounted(() => window.addEventListener('keydown', onKeydown, { capture: true }));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, { capture: true }));
</script>

<style>
/* Everything grows along with the screen, seen from the couch */
.tv {
  overflow: hidden;
  font-size: max(16px, 1.15vw);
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
