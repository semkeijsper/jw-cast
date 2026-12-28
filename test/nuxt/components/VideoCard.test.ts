import { mountSuspended } from '@nuxt/test-utils/runtime';
import { expect, it } from 'vitest';
import { RouterLink } from 'vue-router';
import VideoCard from '~/common/VideoCard.vue';

it('links to the video in the language of the page', async() => {
  const wrapper = await mountSuspended(VideoCard, {
    route: '/es',
    // Without the stub that has no address
    global: { components: { RouterLink } },
    props: { lank: 'pub-a', src: 'https://img.test/x.jpg', title: 'My Video' },
  });

  expect(wrapper.text()).toContain('My Video');
  expect(wrapper.find('a').attributes('href')).toBe('/es/pub-a');
});
