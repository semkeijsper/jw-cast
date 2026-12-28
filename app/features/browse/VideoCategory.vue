<template>
  <section class="mt-6">
    <div class="d-flex align-center ga-2 mb-6">
      <h2 class="text-headline-large font-weight-medium">{{ category.name }}</h2>
      <v-spacer />
      <slot />

      <div v-if="!grid && !(atStart && atEnd)" class="d-none d-md-flex">
        <v-btn
          :aria-label="languageStore.t('btnPrevious')"
          density="comfortable"
          :disabled="atStart"
          :icon="mdiChevronLeft"
          @click="turn(-1)"
        />

        <v-btn
          :aria-label="languageStore.t('btnNext')"
          density="comfortable"
          :disabled="atEnd"
          :icon="mdiChevronRight"
          @click="turn(1)"
        />
      </div>
    </div>

    <v-row
      ref="row"
      v-resize="measure"
      :class="{ 'scroll-row': !grid }"
      @focusin="showWhole"
      @scroll.passive="onScroll"
    >
      <!-- On a small screen, a part of the next card shows that the row goes on -->
      <v-col
        v-for="video in category.media"
        :key="video.guid"
        :cols="grid ? 12 : 10"
        lg="4"
        md="6"
        :sm="grid ? 6 : 5"
      >
        <VideoCard
          :lank="video.languageAgnosticNaturalKey"
          :src="video.images.lss.lg"
          :title="video.title"
        />
      </v-col>
    </v-row>
  </section>
</template>

<script setup lang="ts">
import type { Category } from '~/common/types';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';

const props = defineProps<{ category: Category; grid?: boolean }>();

const languageStore = useLanguageStore();

const row = useTemplateRef('row');
const atStart = ref(true);
const atEnd = ref(false);

function measure() {
  const { scrollLeft, clientWidth, scrollWidth } = row.value!.$el as HTMLElement;
  // The widths are rounded and the position is not, so they can differ a little
  atStart.value = scrollLeft < 5;
  atEnd.value = scrollLeft + clientWidth > scrollWidth - 5;
}

// The videos of another language start at the first one
watch(() => props.category, () => {
  (row.value!.$el as HTMLElement).scrollTo({ left: 0 });
  measure();
}, { flush: 'post' });

// Where the row is going, so that a second click during the animation counts too
let target: number | undefined;
let settled: ReturnType<typeof setTimeout>;

function onScroll() {
  measure();
  clearTimeout(settled);
  settled = setTimeout(() => target = undefined, 150);
}

function turn(direction: number) {
  const element = row.value!.$el as HTMLElement;
  const page = element.clientWidth + Number.parseFloat(getComputedStyle(element).columnGap);
  const left = (target ?? element.scrollLeft) + direction * page;
  target = Math.min(Math.max(left, 0), element.scrollWidth - element.clientWidth);
  element.scrollTo({ left: target });
}

// The arrow keys of a TV remote focus a card of which only the edge is in view
function showWhole(event: FocusEvent) {
  (event.target as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
</script>

<style scoped>
.scroll-row {
  flex-wrap: nowrap;
  /* Room for the shadow of the cards, which scrolling would cut off */
  margin-bottom: -16px;
  overflow-x: auto;
  padding-bottom: 16px;
}
/* Only for a finger: snapping undoes the small steps of a TV remote */
@media (pointer: coarse) {
  .scroll-row {
    scroll-snap-type: x mandatory;
  }
  .scroll-row > * {
    scroll-snap-align: start;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .scroll-row {
    scroll-behavior: smooth;
  }
}
</style>
