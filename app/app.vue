<template>
  <v-app>
    <v-app-bar color="primary" elevation="2" :height="xs ? 56 : 64">
      <v-app-bar-title>JW Cast</v-app-bar-title>

      <template #append>
        <SearchDialog />
        <TutorialDialog />
      </template>
    </v-app-bar>

    <v-main scrollable>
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

onMounted(initCast);
</script>
