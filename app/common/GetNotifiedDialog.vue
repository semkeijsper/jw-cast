<template>
  <v-dialog v-model="dialog" :fullscreen="xs" max-width="480px">
    <v-card>
      <v-toolbar color="primary" density="compact">
        <v-toolbar-title>{{ channel?.ctaLabel }}</v-toolbar-title>

        <template #append>
          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <v-card-text v-if="channel" class="pt-6 pb-4 text-body-large">
        {{ channel.description }}
      </v-card-text>

      <v-card-actions v-if="channel" class="pb-4 px-4">
        <v-btn
          color="#25D366"
          :href="channel.link"
          :prepend-icon="mdiWhatsapp"
          rel="noopener"
          rounded
          style="color: #fff"
          target="_blank"
          variant="flat"
        >
          {{ channel.buttonLabel }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiClose, mdiWhatsapp } from '@mdi/js';

const languageStore = useLanguageStore();
const uiStore = useUiStore();
const { xs } = useDisplay();

const dialog = computed({
  get: () => uiStore.getNotifiedDialog,
  set: v => uiStore.setGetNotifiedDialog(v),
});

const channel = computed(() => languageStore.whatsappChannel);
</script>
