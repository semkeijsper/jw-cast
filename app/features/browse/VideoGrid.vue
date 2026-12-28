<template>
  <v-row>
    <v-col
      v-for="video in videos"
      :key="video.guid"
      cols="12"
      lg="4"
      sm="6"
    >
      <VideoCard
        :src="video.images.lss.lg"
        :title="video.title"
        @click="uiStore.openVideo(video)"
      />
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import type { Video } from '~/common/types';

defineProps<{ videos: Video[] }>();

const uiStore = useUiStore();
</script>
