<template>
  <PageSection>
    <div class="d-flex align-center justify-space-between mb-6">
      <span class="text-headline-large font-weight-medium">{{ category.name }}</span>
      <slot />
    </div>

    <VideoGrid v-if="grid" :videos="category.media" />
    <VideoSwiper v-else :videos="category.media" />
    <v-divider v-if="divider" :class="grid ? 'mt-8' : 'mt-5'" />
  </PageSection>
</template>

<script setup lang="ts">
import type { Category } from '~/common/types';

defineProps<{ category: Category; grid?: boolean; divider?: boolean }>();
</script>
