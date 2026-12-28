<template>
  <v-btn
    v-if="channel"
    :aria-label="channel.label"
    color="primary"
    :href="channel.link"
    rel="noopener"
    target="_blank"
    variant="outlined"
  >
    <v-icon :icon="mdiWhatsapp" :start="smAndUp" />
    <span v-if="smAndUp">{{ channel.label }}</span>
  </v-btn>
</template>

<script setup lang="ts">
import { mdiWhatsapp } from '@mdi/js';
import { whatsappChannels } from '~/config/whatsappChannels';

const languageStore = useLanguageStore();
const { smAndUp } = useDisplay();

const channel = computed(() => whatsappChannels[languageStore.siteLanguage]);
</script>
