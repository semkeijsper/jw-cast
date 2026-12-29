# TVs and old browsers

[The decision](decisions/2026-12-28-tv-mode.md) has the choices behind TV mode. This file has what a TV demands of the code, and what is unproven.

## The oldest browser

The floor is Chromium 85, `build.target` in `nuxt.config.ts`. The browser of a TV is never updated: Samsung's Tizen 6.5 (2022) has about Chromium 85, 7.0 has 94 and 8.0 has 108. Every browser gets the same files.

- **CSS**: `build/flatten-layers.ts` rewrites the stylesheet at the end of a build, because an engine below Chromium 99 drops all of Vuetify's `@layer` rules. `pnpm dev` serves the layers as they are, so check an old browser against `pnpm build`.
- **Methods**: `build/head.js` adds the ones that Chromium 85 lacks. A missing one goes there.
- **`patches/vuetify.patch`**: without it a remote cannot get into a menu in Chromium 85 and 94, whose selector they refuse, and gets stuck on decorative icons. After an update of Vuetify, see whether it is still needed.
- **Below the floor**, `app/spa-loading-template.html` shows one sentence in Dutch and English.

Old Chromium for Linux is `<number>/chrome-linux.zip` under `https://commondatastorage.googleapis.com/chromium-browser-snapshots/Linux_x64/`: 722276 for 80, 782797 for 85 and 911494 for 94. They play no H.264, so the player stays without a picture.

To find a fault on a TV, open the site with `?compat`. A box shows the browser version and every error, also when the app does not start.

## The remote

- Everything works with the arrow keys, OK and Back. `moveFocus` reaches links, buttons, fields and sliders, and nothing else.
- Something always has the focus, or the first press does nothing.
- Back closes a menu through `useBackDialog`. A browser may also only end the full screen, which then closes the menu or the video.
- Samsung's browser gives a page no keys but moves a pointer, which `useSamsungRemote` turns back into keys. It leaves the pointer alone in the search dialog, for the keyboard of the TV, and shows it at the edge of the screen, from where it has to be steered back.

## Styles

The text of TV mode grows along with the screen, so sizes are in `rem`, `vw` and `vh`. TV mode is always dark.

## Unproven

No real TV was used.

1. **The remote of a Samsung.** `samsungRemote.ts` is made from what others report.
2. **Back on an LG**, key 461.
3. **Full screen, and playing a video in a browser as old as that.** It was tried only in today's Chrome.
