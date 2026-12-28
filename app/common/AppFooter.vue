<template>
  <v-footer class="justify-center py-6" color="#0000">
    <v-btn
      class="footer-link"
      href="https://github.com/semkeijsper/jw-cast"
      :prepend-icon="mdiGithub"
      rel="noopener"
      size="small"
      target="_blank"
    >
      {{ languageStore.t('lnkSource') }}
    </v-btn>
  </v-footer>
</template>

<script setup lang="ts">
import { mdiGithub } from '@mdi/js';

const languageStore = useLanguageStore();
</script>

<style scoped>
.footer-link {
  opacity: 0.7;
}
</style>
