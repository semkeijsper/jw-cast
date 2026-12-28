<script setup lang="ts">
import { startLanguage } from '~/common/startLanguage';

definePageMeta({
  alias: '/index.html',
  redirect: ({ hash }) => ({ path: `/${startLanguage(hash, navigator.language)}`, hash: '' }),
});
</script>
