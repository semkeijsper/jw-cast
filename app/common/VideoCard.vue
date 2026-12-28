<template>
  <v-card class="video-card" hover rounded :to="{ params: { videoId: lank } }">
    <v-img
      :aspect-ratio="2 / 1"
      class="align-end"
      cover
      gradient="to bottom, rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.55)"
      :src="src"
    >
      <v-card-title style="color: #fff">{{ title }}</v-card-title>
    </v-img>
  </v-card>
</template>

<script setup lang="ts">
defineProps<{ lank: string; src: string; title: string }>();
</script>
