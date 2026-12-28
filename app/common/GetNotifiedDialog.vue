<template>
  <v-dialog v-if="channel" v-model="dialog" :fullscreen="xs" max-width="480px">
    <template #activator="{ props: button }">
      <v-btn v-bind="button" :aria-label="channel.ctaLabel" color="primary" variant="outlined">
        <v-icon :icon="mdiBell" :start="!xs" />
        <span class="d-none d-sm-inline">{{ channel.ctaLabel }}</span>
      </v-btn>
    </template>

    <v-card>
      <v-toolbar color="primary" density="compact">
        <v-toolbar-title>{{ channel.ctaLabel }}</v-toolbar-title>

        <template #append>
          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <v-card-text class="pt-6 pb-4 text-body-large">
        {{ channel.description }}
      </v-card-text>

      <v-card-actions class="pb-4 px-4">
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
import { mdiBell, mdiClose, mdiWhatsapp } from '@mdi/js';
import { whatsappChannels } from '~/config/whatsappChannels';

const languageStore = useLanguageStore();
const { xs } = useDisplay();

const dialog = ref(false);
const channel = computed(() => whatsappChannels[languageStore.siteLanguage]);
</script>
