<template>
  <div class="tv-home">
    <div class="tv-hero">
      <div v-if="focused" :key="focused.guid" class="tv-hero__image" :style="{ backgroundImage: `url('${heroImage}')` }" />

      <div v-if="focused" class="tv-hero__about">
        <h1 class="tv-hero__title">{{ focused.title }}</h1>
        <div class="tv-hero__time">{{ focused.durationFormattedHHMM }}</div>
        <p class="tv-hero__text">{{ focused.description }}</p>
      </div>
    </div>

    <div class="tv-rows" @mousemove="onPointer">
      <section v-for="category in categories" :key="category.key" class="tv-row" :data-key="category.key">
        <h2 class="tv-row__title">{{ category.name }}</h2>

        <div class="tv-row__cards">
          <div
            v-for="video in category.media"
            :key="video.guid"
            class="tv-row__card"
            @focusin="onFocus($event, video, category)"
          >
            <VideoCard
              :lank="video.languageAgnosticNaturalKey"
              :src="video.images.lss.lg"
              :title="video.title"
            />

            <div v-if="progressOf(video)" class="tv-row__progress">
              <div :style="{ width: `${progressOf(video)}%` }" />
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Category, Video } from '~/common/types';

const props = defineProps<{ categories: Category[] }>();
/** The key of the row that had the focus last */
const row = defineModel<string>('row');

const watching = useWatchingStore();
function progressOf({ languageAgnosticNaturalKey }: Video) {
  const watched = watching.get(languageAgnosticNaturalKey);
  return watched && Math.round(watched.position / watched.duration * 100);
}

const focused = shallowRef<Video>();
const heroImage = computed(() => focused.value?.images.wss?.lg ?? focused.value?.images.lss.lg);
watch(() => props.categories, categories => {
  if (!categories.some(({ media }) => media.some(({ guid }) => guid === focused.value?.guid))) {
    focused.value = categories[0]?.media[0];
  }
}, { immediate: true });

// With the keys the row goes to the top, where the eye is. Under a pointer that
// would put another card in its place, so then it only comes into sight
let byPointer = false;
function onFocus(event: FocusEvent, video: Video, category: Category) {
  focused.value = video;
  row.value = category.key;
  const card = event.currentTarget as HTMLElement;
  if (byPointer) {
    card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  else {
    card.closest('.tv-row')!.scrollIntoView({ block: 'start' });
    card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

// The browser also reports a move when the page scrolls under a pointer that stands still
let last = { x: -1, y: -1 };
function onPointer({ target, screenX: x, screenY: y }: MouseEvent) {
  const card = (target as HTMLElement).closest<HTMLElement>('.video-card');
  if (card && card !== document.activeElement && (x !== last.x || y !== last.y)) {
    byPointer = true;
    card.focus({ preventScroll: true });
    byPointer = false;
  }
  last = { x, y };
}
</script>

<style scoped>
.tv-home {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.tv-hero {
  position: relative;
  flex: none;
  height: 44vh;
  padding: 13vh 50vw 0 4vw;
}
.tv-hero__image {
  position: absolute;
  top: 0;
  right: 0;
  width: 60vw;
  height: 34vw;
  max-height: 60vh;
  background-position: center top;
  background-size: cover;
  animation: appear 0.4s;
}
.tv-hero__image::after {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background:
    linear-gradient(to right, rgb(var(--v-theme-background)), transparent 60%),
    linear-gradient(to top, rgb(var(--v-theme-background)), transparent 50%);
  content: '';
}
.tv-hero__about {
  position: relative;
}
@keyframes appear {
  from { opacity: 0; }
}
.tv-hero__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 2.4rem;
  line-height: 1.15;
}
.tv-hero__time {
  margin-top: 0.6rem;
  font-size: 1.1rem;
  opacity: 0.8;
}
.tv-hero__text {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin-top: 0.6rem;
}
.tv-rows {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}
/* Room for the last row to get to the top */
.tv-rows::after {
  display: block;
  height: 20vh;
  content: '';
}
.tv-row {
  padding-bottom: 1vh;
}
.tv-row__title {
  padding: 1vh 4vw 0;
  font-size: 1.3rem;
  font-weight: 500;
}
.tv-row__cards {
  display: flex;
  gap: 1.2vw;
  padding: 1.5vh 4vw;
  overflow-x: auto;
  /* The cards on both sides of the one with the focus stay in sight */
  scroll-padding: 0 27vw;
  scrollbar-width: none;
}
.tv-rows::-webkit-scrollbar,
.tv-row__cards::-webkit-scrollbar {
  display: none;
}
.tv-row__card {
  flex: none;
  width: 22vw;
  /* So that a part of the next row always shows, which a pointer needs to go on */
  scroll-margin-bottom: 9vh;
}
.tv-row__card :deep(.video-card) {
  transition: transform 0.15s;
}
.tv-row__card :deep(.video-card:focus) {
  z-index: 1;
  transform: scale(1.06);
}
.tv-row__progress {
  height: 0.35rem;
  margin-top: 0.9rem;
  border-radius: 0.2rem;
  background: rgba(var(--v-theme-on-surface), 0.25);
}
.tv-row__progress div {
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
}
.tv-row__card :deep(.v-card-title) {
  font-size: 1.05rem;
  line-height: 1.3;
}
</style>
