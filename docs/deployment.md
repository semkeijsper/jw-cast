# Deployment

## Staging

The steps are in `CLAUDE.md`. `.github/workflows/staging.yml` does the rest, and runs only in the mirror, `semkeijsper/jw-cast-staging`. Staging needs a repo of its own because GitHub gives each repo one Pages site, and the live site has that of `jw-cast`.

- **Git refuses the push.** Staging serves work that is not in the trunk yet, or somebody deployed something newer. Get that work merged, or start again from the newest trunk. Only when it is certainly abandoned: `git push staging HEAD:master --force-with-lease=master:<abandoned commit>`.
- **Trying out a branch.** `pnpm deploy:staging` always forces, and takes offline what the branch lacks. Use it only for a branch that already contains what staging serves.
- **GitHub refuses a workflow file.** Claude may not push a new or changed file under `.github/workflows/`. Push a side branch to the mirror, let Sem commit the same file there, and then push the trunk.
- **"No artifacts named github-pages were found".** Running the failed job again cannot work, because the run then has two artifacts. Start a new run:

  ```bash
  gh api -X POST repos/semkeijsper/jw-cast-staging/actions/workflows/staging.yml/dispatches -f ref=master
  ```

## What differs per build

| Variable | Staging | Live site |
|---|---|---|
| `NUXT_APP_BASE_URL` | `/jw-cast-staging/` | not set. Any address other than `/` keeps the build out of search engines |
| `NUXT_PUBLIC_SITE_URL` | the address of staging | not set |
| `GOOGLE_ANALYTICS` | not set | `true`. Every other build leaves Google's script out, because it would count as a visit to the live site |

## Pages

GitHub Pages serves files and nothing else.

- Each language has a page (`nl.html`) with the title and description for search engines and link previews. `build/page-head.ts` fills them and makes the sitemap.
- For the address of a video GitHub answers with `404.html`, which starts the app at that address. The status is 404, which people do not notice.
- The build uses the preset `github_pages` for its `.nojekyll`: without that file a site that is served from a branch loses `_nuxt/` and `_fonts/`.

## Google Analytics

Google does not get to know which video somebody watches. `page_location` in `nuxt.config.ts` hides the address of the first page. Google's script sends the real addresses of what comes after it, whatever we set, until three switches are off in Google Analytics. Only Sem can do that: Admin → Data streams → the web stream → Enhanced measurement.

- "Page changes based on browser history events", in the advanced settings of Page views
- "Outbound clicks"
- "File downloads"

## Replacing the live site

**This needs Sem's yes.** The steps were tried on a local server that answers like GitHub Pages, and never on the live site.

Before:

1. Sem has tried staging on real devices: a Chromecast, a Samsung TV and an iPhone.
2. The three switches above are off.
3. Sem looks at the Pages settings of `jw-cast`: "Deploy from a branch", `gh-pages`, root. Claude cannot read them.
4. The commit for the way back is ready, and not pushed.

The switch:

1. On the newest trunk: `GOOGLE_ANALYTICS=true pnpm build`.
2. Put the build in a folder of its own, next to the repo. A checkout of `gh-pages` in the repo itself has no `.gitignore`, and would send `node_modules` to the live site.

   ```bash
   git fetch origin gh-pages && git worktree add --detach ../jw-cast-live FETCH_HEAD
   git -C ../jw-cast-live rm -rq --ignore-unmatch . ':!js' ':!css'
   cp -a .output/public/. ../jw-cast-live/
   git -C ../jw-cast-live add -A && git -C ../jw-cast-live status --short
   ```

   The old `js/` and `css/` stay for two weeks: a browser that still has the old page in its cache is blank without them.
3. Look whether `.nojekyll` and `CNAME` are there. Without the first the site is blank, and without the second the domain is lost.
4. Make one commit and push it with `git push origin HEAD:gh-pages`, without force. The `git subtree push` in the README on `master` does not fit this build.
5. It is live after about 70 seconds, plus at most 10 minutes of cache. Look at `/`, `/#/nl`, `/nl`, `/tv`, a video and its reload, on a phone and a computer.
6. Submit `https://jwcast.semdev.nl/sitemap.xml` in Google Search Console.

Visitors keep their languages, quality and volume, and the old addresses (`/#/nl`) go on working.

The way back is a commit on top of `gh-pages`, without force, with:

- the files of `874a87b`
- the new `_nuxt/`, `_fonts/` and `.nojekyll`, for tabs that are open
- this `404.html`, so that an address of the new site opens the old one in the right language:

  ```html
  <!DOCTYPE html>
  <title>JW Cast</title>
  <script>location.replace('/#/' + (location.pathname.replace(/^\/tv(?=\/|$)/, '').split('/')[1] || ''))</script>
  ```

Afterwards:

- The trunk becomes the new `master`. Correct `CLAUDE.md`, the README and this file then.
- Tabs of the old site link to the guide under `#handleiding` in the README on `master`.
- The old `js/` and `css/` can go after two weeks.
