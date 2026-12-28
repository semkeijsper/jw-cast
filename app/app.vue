<template>
  <v-app :theme="tv ? 'dark' : undefined">
    <v-app-bar v-if="!tv" color="primary" :height="xs ? 56 : 64">
      <v-app-bar-title>JW Cast</v-app-bar-title>

      <template #append>
        <SearchDialog />
        <TutorialDialog />

        <v-btn
          v-if="mdAndUp"
          :aria-label="languageStore.t('tvMode')"
          :icon="mdiTelevision"
          :to="`/tv/${languageStore.siteLanguage}`"
        />
      </template>
    </v-app-bar>

    <v-main>
      <NuxtPage />
      <AppFooter v-if="!tv" />
    </v-main>

    <CastBar />
    <CastErrorSnackbar />
    <CastDebugPanel />
    <VideoDialog v-if="!tv" />
  </v-app>
</template>

<script setup lang="ts">
import { mdiTelevision } from '@mdi/js';
import { langTag } from '~/config/locales';

const { xs, mdAndUp } = useDisplay();
const languageStore = useLanguageStore();
const route = useRoute();
const router = useRouter();
// pages/tv has its own bar and its own player
const tv = computed(() => route.path.startsWith('/tv/'));
const { initCast } = useCast();

onMounted(() => {
  initCast();
  // On Back, Vuetify closes an open menu or dialog, except when this mark of
  // Vue Router is on the page below it, which the first page of a visit has
  history.replaceState({ ...history.state, replaced: false }, '');
});

watch(() => languageStore.isUnknown, unknown => {
  if (unknown) {
    router.replace({ params: { ...route.params, language: 'en' } });
  }
}, { immediate: true });

// The tags for search engines are in the page itself (build/page-head.ts)
useHead({
  title: () => languageStore.t('title'),
  htmlAttrs: { lang: () => langTag(languageStore.siteLanguage) },
});

// After a deploy, an open page asks for files that are gone. Without a
// connection it stays as it is
useNuxtApp().hook('app:chunkError', () => fetch(location.href).then(() => reloadNuxtApp(), () => {}));
</script>
