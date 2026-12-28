<template>
  <v-snackbar v-model="castFailed" color="error" location="top" :timeout="6000">
    {{ languageStore.t('lblCast') }}: {{ languageStore.t('msgGeneralErrorDialogBody') }}

    <template #actions>
      <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="castFailed = false" />
    </template>
  </v-snackbar>
</template>

<script setup lang="ts">
import { mdiClose } from '@mdi/js';

const languageStore = useLanguageStore();
const { castFailed } = useCast();
</script>
