# The shape of the app

Decided 2026-12-28. `docs/cleanup-jobs.md` lists the work that gets the code there.

## Choice

1. **Feature folders.** `app/features/{browse,search,player,cast}` each hold their own components, state, logic and types. `app/common` holds what several features need. The page and `app.vue` join the features. `player` may use `cast`; no other feature uses another, and `common` uses none. A test guards this.
2. **The URL is the state** for the site language and the open video. No flag or store repeats it.
3. **Every fetch from jw.org is a `useAsyncData` with its inputs in the key**, so a late answer never replaces a newer one, and a failure gives an error with a retry. Search is the exception: its pages add up in one list, which starts over with each new query.
4. **One stylesheet for every browser**, with Vuetify's cascade layers flattened at build time.
5. **One typed table per locale** for our own texts and search metadata. The sitemap and the page heads are made from it.

## Why

- The same fact kept in two places causes most of the bugs: wrong subtitles, a dead Forward button, a catalog that loads twice.
- The separate TV stylesheet crashed Chromium 85 while its tests passed. Nobody saw it, because nobody develops on a TV.

## Not chosen

- **Nuxt layers.** They add a config per feature, for fewer than 40 files.
- **An extra stylesheet for old browsers only.** Modern browsers would save CSS, but faults would again show on TVs alone.
- **Dropping Pinia.** It saves no code, and tests would lose their reset.

## Price

- A fault in the flattening reaches everyone, not only TVs.
- The flattening uses an internal file of Vuetify. If that changes, the build fails.
- Each language of a video costs a request the first time, unless the catalog on the page has it.
