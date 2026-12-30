# TVs and old browsers

[The decision](decisions/2026-12-28-tv-mode.md) has the choices behind TV mode. This file has what a TV demands of the code, and what is unproven.

## The oldest browser

The floor is Chromium 85, `build.target` in `nuxt.config.ts`. The browser of a TV is hardly ever updated: Samsung's Tizen 6.5 (2022) has about Chromium 85, 7.0 has 94 and 8.0 has 108. [Samsung's own table](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html) is about apps, and the browser can be newer: a Tizen 5.5 TV (2020), with Chromium 69 for apps, starts the site. Every browser gets the same files.

- **CSS**: `build/flatten-layers.ts` rewrites the stylesheet at the end of a build, because an engine below Chromium 99 drops all of Vuetify's `@layer` rules. `pnpm dev` serves the layers as they are, so check an old browser against `pnpm build`.
- **Methods**: `build/head.js` adds the ones that Chromium 85 lacks. A missing one goes there.
- **`patches/vuetify.patch`**: without it a remote cannot get into a menu in Chromium 85 and 94, whose selector they refuse, and gets stuck on decorative icons. After an update of Vuetify, see whether it is still needed.
- **Below the floor**, `app/spa-loading-template.html` shows one sentence in Dutch and English.

Old Chromium for Linux is `<number>/chrome-linux.zip` under `https://commondatastorage.googleapis.com/chromium-browser-snapshots/Linux_x64/`: 722276 for 80, 782797 for 85 and 911494 for 94. They play no H.264, so the player stays without a picture.

To find a fault on a TV, open the site with `?compat`. A box shows the browser version and every error, also when the app does not start. Another shows the size of the page and what the last presses on the remote sent, so a photo tells how a remote works.

## The remote

- Everything works with the arrow keys, OK and Back. `moveFocus` reaches links, buttons, fields and sliders, and nothing else.
- Something always has the focus, or the first press does nothing.
- Back is a key of its own on a TV, 461 on an LG and 10009 on a Samsung. The page turns it into Escape for what is open, because Vuetify knows only that one. A browser may also go back in the history instead, for which there is `useBackDialog`.
- Back closes the menu first, and then the video. A browser may also only end the full screen, which then closes the menu or the video.
- The buttons for a video (play, pause, stop, rewind, forward) have only a `keyCode`, the same on LG and Samsung: `mediaKey`.
- A text field with the focus opens the keyboard of an LG, which then takes every key. So Enter in the search goes to the results, and there is no sort menu, because that has a text field inside.
- Samsung's browser gives a page no arrow keys but moves a pointer, and OK clicks. The pointer stays visible, because the bar of the browser itself needs it too. `useTvPointer` gives the focus to what is under it, and scrolls when it rests at the edge of the screen.
- With a pointer there is no way to hold an arrow key. So the player has buttons to go back and forward, and the arrows beside the letters of a menu can be clicked.

## Styles

The text of TV mode grows along with the screen, so sizes are in `rem`, `vw` and `vh`. TV mode is always dark.

The bar of Samsung's browser takes about a sixth of the screen, and what is left at a zoom of 125% is about 1536 by 750. Two rows of videos fit in that.

## The browser of an LG

webOS 22 to 26 have [Chromium 87, 94, 108, 120 and 132](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine). Snapshot 812859 is 87 and 1058929 is 108, and Chrome for Testing has 120 and 132, which do play H.264. Start them with a window (`xvfb-run`), because the old ones refuse the full screen without one. For the others, answer a request for an `.mp4` with a WebM file.

[LG's simulator](https://webostv.developer.lge.com/develop/tools/simulator-introduction) has the same versions, the remote and the keyboard of the TV, and plays the videos of jw.org. It runs installed apps, so give it a folder with an `appinfo.json` and an `index.html` that goes to the address of the site. With `"disableBackHistoryAPI": true` in the `appinfo.json`, Back is key 461, and otherwise it goes back in the history. On Linux it needs `--no-sandbox` after the folder, and `xvfb-run` when there is no screen. Its download comes with a license, which Sem accepted on 2026-12-29: never put the simulator or a part of it in this repo.

## Unproven

1. **The pointer of a Samsung.** That it moves with the arrow keys and gives a page no keys was seen on a 2020 model. How TV mode works with it was tried only with a pointer in Chrome and in Chromium 85 and 94: whether that TV sends moves while the pointer rests at the edge, and what Back does, is unknown.
2. **The browser of an LG.** The simulator runs apps and not that browser, so what it does on Back, and whether it passes on the buttons for a video, is unknown. The app takes key 461, a step back in the history, or both.
