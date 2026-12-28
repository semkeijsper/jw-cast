<template>
  <div class="tv-next">
    <img alt="" class="tv-next__image" :src="video.images.lss.lg">

    <div class="tv-next__about">
      <div>{{ languageStore.t('hdrComingUpNext') }}</div>
      <h2 class="tv-next__title">{{ video.title }}</h2>

      <div class="tv-next__buttons">
        <v-btn ref="button" :prepend-icon="mdiPlay" @click="emit('play')">
          {{ languageStore.t('btnPlay') }} ({{ seconds }})
        </v-btn>

        <v-btn :prepend-icon="mdiClose" @click="emit('close')">{{ languageStore.t('btnClose') }}</v-btn>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { VBtn } from 'vuetify/components';
import type { Video } from '~/common/types';
import { mdiClose, mdiPlay } from '@mdi/js';

defineProps<{ video: Video }>();
const emit = defineEmits<{ play: []; close: [] }>();

const languageStore = useLanguageStore();

const seconds = ref(10);
const countdown = setInterval(() => {
  seconds.value--;
  if (seconds.value === 0) {
    clearInterval(countdown);
    emit('play');
  }
}, 1000);
onBeforeUnmount(() => clearInterval(countdown));

const button = useTemplateRef<VBtn>('button');
onMounted(() => button.value!.$el.focus());
</script>

<style scoped>
.tv-next {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  gap: 2rem;
  align-items: center;
  width: 60vw;
  padding: 1.6rem;
  border-radius: 0.6rem;
  background: rgba(0, 0, 0, 0.85);
  transform: translate(-50%, -50%);
}
.tv-next__image {
  flex: none;
  width: 22vw;
  border-radius: 0.3rem;
}
.tv-next__title {
  margin: 0.4rem 0 1.2rem;
  font-size: 1.6rem;
  line-height: 1.2;
}
.tv-next__buttons {
  display: flex;
  gap: 1rem;
}
</style>
