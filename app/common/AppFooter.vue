<template>
  <v-footer class="footer text-body-small d-flex justify-center ga-4 py-6" color="#0000">
    <v-btn
      :href="GITHUB_URL"
      :prepend-icon="mdiGithub"
      rel="noopener"
      size="small"
      target="_blank"
    >
      {{ languageStore.t('lnkSource') }}
    </v-btn>

    <v-btn
      :href="FEEDBACK_URL"
      :prepend-icon="mdiCommentQuoteOutline"
      rel="noopener"
      size="small"
      target="_blank"
    >
      {{ languageStore.t('feedback') }}
    </v-btn>
  </v-footer>
</template>

<script setup lang="ts">
import { mdiCommentQuoteOutline, mdiGithub } from '@mdi/js';
import { FEEDBACK_URL, GITHUB_URL } from '~/config/links';

const languageStore = useLanguageStore();
</script>

<style scoped>
.footer {
  opacity: 0.7;
}
</style>
