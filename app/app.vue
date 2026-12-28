<template>
  <v-app>
    <v-app-bar color="primary" :height="xs ? 56 : 64">
      <v-app-bar-title>JW Cast</v-app-bar-title>

      <template #append>
        <SearchDialog />
        <TutorialDialog />
      </template>
    </v-app-bar>

    <v-main>
      <NuxtPage />
      <AppFooter />
    </v-main>

    <CastBar />
    <CastErrorSnackbar />
    <CastDebugPanel />
    <VideoDialog />
  </v-app>
</template>

<script setup lang="ts">
const { xs } = useDisplay();
const { initCast } = useCast();

onMounted(() => {
  initCast();
  // On Back, Vuetify closes an open menu or dialog, except when this mark of
  // Vue Router is on the page below it, which the first page of a visit has
  history.replaceState({ ...history.state, replaced: false }, '');
});

// After a deploy, an open page asks for files that are gone. Without a
// connection it stays as it is
useNuxtApp().hook('app:chunkError', () => fetch(location.href).then(() => reloadNuxtApp(), () => {}));
</script>
