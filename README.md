# JW Cast

Watch the videos of [jw.org](https://www.jw.org) with the sound in one language and the subtitles in another. Play them in the browser, on a Chromecast or in the browser of a TV, or download the video and its subtitles.

- Live: https://jwcast.semdev.nl
- Staging: https://semkeijsper.github.io/jw-cast-staging/

The app has no server of its own. Videos, subtitles and texts come straight from jw.org.

## This branch

`feature/nuxt-4-migration` holds the new version, in Nuxt 4 and Vuetify 4. It runs on staging only. The live site is still built from `master`.

## Development

Needs Node 22 or later and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm lint
pnpm test
pnpm build      # writes the site to .output/public
pnpm test:e2e   # plays a video in Microsoft Edge, needs internet
```

Set `E2E_BROWSER_CHANNEL=chrome` to run the last one in Chrome.

- [CLAUDE.md](CLAUDE.md): how the code is organised and the rules for changing it
- [docs/deployment.md](docs/deployment.md): staging, and replacing the live site
- [docs/chromecast.md](docs/chromecast.md) and [docs/tv.md](docs/tv.md): what casting and TVs demand
- [docs/decisions](docs/decisions): the choices and their reasons
