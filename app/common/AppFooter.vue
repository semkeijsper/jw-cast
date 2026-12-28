<template>
  <v-footer class="justify-center py-6" color="#0000">
    <v-btn
      class="opacity-70"
      href="https://github.com/semkeijsper/jw-cast"
      :prepend-icon="mdiGithub"
      rel="noopener"
      size="small"
      target="_blank"
    >
      GitHub
    </v-btn>
  </v-footer>
</template>

<script setup lang="ts">
import { mdiGithub } from '@mdi/js';
</script>
