<script setup lang="ts">
import { startLanguage } from '~/common/startLanguage';
import { isTv } from '~/common/tv';

definePageMeta({
  alias: ['/index.html', '/tv'],
  redirect: ({ hash, path }) => {
    const mode = path.startsWith('/tv') || isTv(navigator.userAgent) ? '/tv' : '';
    return { path: `${mode}/${startLanguage(hash, navigator.language)}`, hash: '' };
  },
});
</script>
