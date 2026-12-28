# Cleanup jobs

Ten pull requests that bring the app to [its decided shape](decisions/2026-12-28-shape-of-the-app.md). Job 10 deletes this file.

The project files hold the evidence, in `cleanup/`: `reports/` has the full findings with file and line, `prototypes/` has working patches, `tools/` has the browser scripts. The patches overlap and were made on commit `f91b928`. Read them as examples and do not apply them. Where a report and this file differ, this file wins.

## Starting point

Measured on 2026-12-28 at `46a9b04`.

| | Now | Expected at the end |
|---|---|---|
| `app/` | 5,240 lines | about 2,500 |
| `nuxt.config.ts` and `build/` | 543 lines | about 220 |
| Hand-written sitemap | 307 lines | generated |
| Tests | 1,719 lines, 109 tests | fewer lines, more behaviour |
| `CLAUDE.md` and `README.md` | 586 lines | about 125 |
| CSS before the page shows | 114 KB gzipped | about 45 KB |
| CSS on an old TV | 2.1 MB | about 0.5 MB |
| Icon font | 403 KB | none |
| All JavaScript | 264 KB gzipped | about 230 KB |
| Built site | 7.7 MB | under 2 MB |

Lint, type check, the 102 unit and component tests and the 7 browser tests pass. On an Android phone with a real Chromecast, casting and the player work and Reconnect does not. A Samsung TV and an iPhone are untested.

## Rules for every job

- Read the decision records and the reports named in the job first.
- Touch only the files of your job and their specs. Report anything else you find instead of fixing it.
- Put a new browser test in a file of its own. Only jobs 2, 3 and 6 change the existing files in `test/e2e/`.
- Of two jobs side by side, the second to merge first merges the trunk and runs every check again.
- Correct or delete what your change makes untrue in `CLAUDE.md`, and nothing else there.
- Reproduce a bug before fixing it, and leave a test that fails without the fix.
- Keep Chromium 85 working: no API or CSS from a later version without a check there.
- Run `pnpm lint`, `pnpm test`, `pnpm build` and `E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`.
- Say in the pull request how many lines went and what was not tested.

## Order

| Step | Jobs | |
|---|---|---|
| 0 | the pull request that repairs Reconnect | must be merged before job 1 |
| 1 | 1 | alone, it moves every file |
| 2 | 2 | alone, it touches every template |
| 3 | 3 | alone, the other jobs build on it |
| 4 | 4, 5, 6 | side by side |
| 5 | 7, 8 | side by side, 7 needs 6 |
| 6 | 9 | alone, it may fix anything |
| 7 | 10 | last |

## 1. Lay the foundation

**Effort** high. **Lines** about −50. **Report** `build.md` 1, 5, 13 and 14.

- Keep staging, development and test visits out of the live site's statistics. They use the same Google Analytics id, so every test run counts as a visitor today. Off by default, on only for a build meant for the live site, and also off for the browser suite.
- Stop the crash in Chromium 85: drop `@property` rules in `build/legacy-css.ts` (3 lines). Job 2 replaces that file.
- Move all code into `app/features/*` and `app/common`, flat per folder. `VideoCard` and the footer go to `common`, the playback store and the cast types to `cast`, `fetchSearch` and its token to `search`.
- List each feature folder in `imports.dirs`, and run `nuxt prepare` after changing it. The pattern `features/*` registered nothing.
- Add a test that guards the boundaries, components included, because auto-imports hide them. Only `compat.ts` may break the rule, until job 2.
- Lint the whole repo instead of `app/`, and add a workflow that runs lint, test and build on every pull request. If GitHub refuses the file, put it in `workflow-update/`.
- `CLAUDE.md`: delete the parts that only repeat code (file tree, Vuetify 2 table, store tables, component example, formatting rules). `README.md`: replace it, because it describes the Vue 2 app and its deploy command would overwrite the live site.

**Files** everything, but only moved. **Check** no behaviour changes: same tests green, same built pages, and a page load that sends nothing to Google.

## 2. One stylesheet, SVG icons and a smaller build

**Effort** xhigh. **Needs** 1. **Lines** about −1,200, of which 325 tests. **Reports** `styling.md` 1 to 11, `build.md` 2 to 4 and 8 to 11.

- Flatten the cascade layers once at build time, for every browser. The twins, the swap script, the theme plugin and the layer table go. This also ends the hang when a device below Chromium 99 switches to dark mode.
- In the same pass: guard `@property` with `@supports`, rewrite `color-mix()`, split `margin-inline` and `padding-inline`, and turn cssnano off. Text colours are wrong on every Samsung TV without this.
- Icons from `@mdi/js`, imported where they are used. Give every icon button an `aria-label` from a jw.org key, and let the browser tests find buttons by that name.
- Turn off unused Vuetify utilities and colours, and load only the three used Roboto weights.
- Put repeated props in Vuetify's `defaults`. Replace class names that Vuetify 4 does not have, and shadows above 5.
- Leave dark mode, the page reset and page scrolling to Vuetify.
- One inline head script for the missing methods and for `?compat`, which becomes a plain box with the browser version and all errors, readable even when the app does not start.
- Load the Cast script from `initCast()` after its callback is set. In the built page the script tag now comes first.
- Remove `@mdi/font`, `@teages/nuxt-legacy`, `@vitejs/plugin-legacy`, `postcss-viewport-unit-fallback`, `eslint-plugin-import-lite`, the Plyr patch, `.npmrc` and the pnpm settings that do nothing.

**Files** `nuxt.config.ts`, `build/`, `package.json`, styles, `initCast()` in `useCast.ts`, and every template lightly. **Check** five loads each in Chromium 85 and 94 and the current one, light and dark; switch the theme while open; compare computed styles with `tools/styling/diff.mjs`; look at the cast bar in every state.

## 3. The URL and the data

**Effort** xhigh. **Needs** 2. **Lines** about −350. **Reports** `data.md` 2 to 4 and 6, `pages.md` A1, A3 to A5, A10, B1 and B3, `player.md` 1.1 to 1.4 and 2.1, `text.md` A6, A7 and B1.

- The dialog is open when the URL has a video. A card is a real link, so keyboard, Back, Forward and "open in new tab" work. `useVideoRoute` and `videoDialog` go.
- Audio and subtitles are each fetched in their own language, never guessed from the opened item. This fixes subtitles in the wrong language after an audio switch or a pasted link.
- `useAsyncData` for languages, translations, categories, videos and subtitles. A failed video shows a retry button instead of an endless spinner.
- A video that is missing in the site language opens in English. An unknown video returns to the catalog with a message.
- The catalog no longer waits for translations, no longer loads twice on a language switch, and says so when a language has no videos.
- `/#/en` links from the live site keep their language. Chinese, Filipino and Norwegian browsers land on their own language.
- The language choice moves to `useCookie` without the persistence plugin (choice H).
- The `ui` store goes. Each dialog holds its own open state, the transcript panel state moves to `features/player`, and the opened video to `common`.

**Files** `common/` stores and API, `app.vue`, `pages/`, `features/player/useMediaItems.ts`, the open and close code in `VideoDialog.vue`, the fetch in `VideoCategory.vue`, `VideoCard.vue`, `LanguageSelect.vue`, the persistence plugin in `package.json` and `nuxt.config.ts`, and the few lines that use the `ui` store in every other component. **Check** the scripts in `tools/data` and `tools/pages` that fail today; a visit with the cookies of the live site; first card not later than now.

## 4. Search

**Effort** high. **Needs** 3. **Beside** 5 and 6. **Lines** about −300. **Reports** `pages.md` A2, A6, A7 and B2, `data.md` 4e, `text.md` A5, B3 and C1.

- `v-infinite-scroll` for paging, loading, errors and retry. A failed next page keeps the results already shown.
- Ask for the token with each search. The browser caches it for 30 minutes, so no state or 401 handling is needed.
- Recognise every form of jw.org video link, including the current `?item=` one.
- Clearing the field or changing the language drops running requests.
- Show the messages and sort labels that jw.org sends (choice G).

**Files** `features/search/`. **Check** clear while loading, a failing third page, no results in Spanish, every link form, the list on a phone.

## 5. Catalog, guide and footer

**Effort** high. **Needs** 3. **Beside** 4 and 6. **Lines** about −300 with all choices. **Reports** `pages.md` A8, B4 to B7, `text.md` A1, D2 and D3.

- One catalog component with native scrolling rows, without Swiper (choice B).
- The guide as one list (choice C) and the WhatsApp button as a link (choice D).
- The Feedback buttons (choice A).
- `VideoCard` with Vuetify's own gradient and hover, page width from Vuetify's container.

**Files** `features/browse/`, `app.vue`, the page template, `TutorialDialog`, `GetNotifiedDialog`, `AppFooter`, `PageSection`, `VideoCard`, `settings.scss`, their tables in `config/`, and Swiper in `package.json` and `nuxt.config.ts`. **Check** rows with mouse, touch and keyboard, on a phone, at 1920 px and in Chromium 85.

## 6. Player and transcript

**Effort** xhigh. **Needs** 3. **Beside** 4 and 5. **Lines** about −490. **Report** `player.md` 1.11, 1.12, 2.2, 2.3 and 2.7.

- Keep one `<track>` and change its source, instead of removing and adding tracks.
- Captions that were switched off stay off after an audio switch.
- One frame for playing, loading, failing and casting. One transcript panel, placed by CSS.
- The transcript button through `<Teleport>`, with a translated name.
- The cast bar no longer covers the last lines of the transcript on a phone.
- Repair the browser test for resuming, which takes a branch that tests nothing, and the wait in `helpers.ts:94`.
- Halve the fullscreen CSS: one class on the player instead of every rule written twice (`styling.md` 12).

**Files** `features/player/`, `test/e2e/`. **Check** a subtitle switch never reloads the video; resume; fullscreen; the transcript on a phone, on a desktop and in Chromium 85.

## 7. Cast

**Effort** xhigh. **Needs** 6. **Beside** 8. **Lines** about −430. **Report** `player.md` 1.5 to 1.10, 2.4 to 2.6, 2.8 and 4.

- Show an error when starting a cast fails. Today it is silent, because Google's SDK reports the failure in an order the test fake does not copy.
- Keep how Reconnect works, and its tests, as the pull request of step 0 left them.
- After Stop, no offer to reconnect. Take the name of the TV from the device: on a computer the bar may name the app instead.
- Volume, pause and seek react at once, and the seek bar works by keyboard.
- One `playback.cast` object instead of thirteen exported refs. `lastCast` in localStorage in a few lines.
- `@types/chromecast-caf-sender` instead of our own SDK types.
- The button says "Casten" (choice F).
- A browser test that casts, pauses, seeks and stops against a fake SDK that behaves like the real one.
- Keep the debug panel and log until Reconnect is confirmed on a real Chromecast. Then delete both, about 200 lines.

**Files** `features/cast/`, `package.json`. **Check** `tools/player/caf.test.ts`, which runs `useCast` against Google's real framework file; the README in `tools/` says how. A real Chromecast stays untested.

## 8. Texts and search metadata

**Effort** high. **Needs** 4, 5 and 6. **Beside** 7. **Lines** about −730, of which 307 sitemap. **Reports** `text.md` A3, A4, B4 to B6, B8, C, D1 and D4 to D7, `build.md` 6, 7 and 14.

- One `config/locales.ts` for our own texts, titles and descriptions. A missing text or a mistyped key fails the build.
- English keeps a text for every key the app uses, because the page does not wait for translations. The other languages keep only what jw.org lacks.
- The typed keys include those of job 7: `lblCast`, `btnResume`, `msgGeneralErrorDialogBody`, `lblDisconnectCast`, and the ones for play, pause, mute and subtitles.
- Correct the Polish and Danish word for subtitles.
- Page heads and sitemap made from that table. Pages at `/nl` instead of a redirect to `/nl/`.
- Nuxt's own `404.html` replaces ours and its restore script. Today's `staging.yml` fails without ours, so if GitHub refuses the new workflow, wait with this until Sem has moved it.
- A name in the web manifest, and a shorter `staging.yml` that no longer has to patch files.

**Files** `config/`, `common/language.ts`, `nuxt.config.ts`, `build/`, `public/`, `staging.yml`, and text keys in templates outside `features/cast/`. **Check** the head of every page with and without the staging address; a video link opened directly on staging; `/ja` with jw.org blocked.

## 9. Final check

**Effort** xhigh. **Needs** 7 and 8.

- With fresh eyes, compare staging with the live site, feature by feature, on desktop and phone size and in Chromium 85.
- Look for unused files, exports and packages with Knip, once.
- Fix what is small, and list the rest with a recommendation.
- Write the list below as steps Sem can follow.

Only real devices can show: whether a 2022 Samsung TV loads and plays; Reconnect after closing the browser; Stop, seek and volume on a Chromecast; the name of the TV when casting from a computer; Android's back button and keyboard; rotating a phone; an iPhone.

## 10. Documentation

**Effort** high. **Needs** 9. **Lines** about −200, after what the other jobs removed.

- `CLAUDE.md` at about 100 lines: the two apps and the live site, how to work here, what to ask Sem, commands, staging, and rules that no tool checks. Detail moves to the code or to `docs/`.
- Check `docs/chromecast.md` against the code. Delete this file.

## Choices Sem agreed to

Each changes something visitors see or have. Sem agreed to all eight as advised, on 2026-12-28.

| | Choice | Decided | Job |
|---|---|---|---|
| A | The Feedback buttons open a dead link, `forms.gle/REPLACE_ME`. Give a form address, or remove them. | Remove until there is a form | 5 |
| B | Native scrolling rows instead of Swiper: about 30 KB less, but no dragging with a mouse. | Yes | 5 |
| C | The guide as one list instead of five steps. The text stays. | Yes | 5 |
| D | The WhatsApp button opens the channel directly, without a dialog. | Yes | 5 |
| E | Subtitles start in the site language for new visitors. Now they are Dutch for everyone. | Yes | 3 |
| F | The cast button says "Casten" instead of "Afspelen". | Yes | 7 |
| G | The sort menu in search appears with the first results, as on the live site. | Yes | 4 |
| H | Keep the saved languages in the two cookies of the live site. Its visitors keep their choice, staging testers choose once more. | Yes | 3 |
