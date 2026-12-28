<script setup lang="ts">
import { startLanguage } from '~/common/startLanguage';

definePageMeta({
  redirect: ({ hash }) => ({ path: `/${startLanguage(hash, navigator.language)}`, hash: '' }),
});
</script>
