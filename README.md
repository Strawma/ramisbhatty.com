# My personal website for super important stuff

## Development Info

SvelteKit app created using sv create.
Installed addons:

- Typescript
- Prettier
- Eslint
- Tailwindcss (typography, forms)

Uses pnpm package manager.

The `.node-version` file selects Node.js 24.22.0 for Cloudflare Workers Builds and CI, and
`packageManager` in `package.json` pins pnpm `12.30.1` across local development, CI, and
Workers Builds. Node.js 22.19 or newer is required by the Cloudflare CLI (`cf`). Use Unix-native
tools in the development environment.

### Local development

Install a current Node.js release and pnpm inside the Unix environment, rather than using a
Windows installation exposed through `/mnt/c` in WSL. For example, with `nvm`:

```bash
nvm install "$(cat .node-version)"
nvm use "$(cat .node-version)"
npm install --global pnpm@latest
pnpm install
```

To update dependencies to their latest versions within the declared ranges, use:

```bash
pnpm update
```

To request newer major versions as well, use `pnpm update --latest` and run the validation
commands before committing the resulting lockfile.

The security override in `pnpm-workspace.yaml` raises Tailwind Typography's
`postcss-selector-parser` dependency to 7.1.6 or newer. ESLint 10.15 and `typescript-eslint`
8.73 now depend on `minimatch` 11 directly, so no `minimatch` override is needed. Recheck
`pnpm why postcss-selector-parser` and `pnpm audit` when upgrading `@tailwindcss/typography`;
remove the override once upstream no longer needs it. `@cloudflare/vite-plugin` 2.2.0,
`@cloudflare/vitest-plugin` 1.13.0, `cf` 1.2.0, and Wrangler 4.173.1 (pulled transitively by
`@sveltejs/adapter-cloudflare`) resolve patched `undici` 8.13.1 and `zod` 4.6.6.
Miniflare pins patched `sharp` itself, so these packages need no security overrides. Run
`pnpm why undici` and `pnpm audit` after updates to check the resolved dependency tree.

The app uses stable SvelteKit 3 and Cloudflare adapter 10 targeting Cloudflare Workers with Static
Assets, configured in `cloudflare.config.ts`. Import Cloudflare bindings from `cloudflare:workers`;
their shared types live in `Cloudflare.Env` in `src/app.d.ts`. Bindings are read when handling
requests, and local development uses the adapter's platform proxy. The `#lib/*` import map uses
explicit file extensions so Vite and TypeScript resolve the same files.

The Workers unit tests use Vitest 5 with `@cloudflare/vitest-plugin`. Their SvelteKit configuration
omits the deployment adapter because the test plugin supplies native Workers bindings and an
isolated D1 database. Adapter emulation would shadow those test bindings.

### TypeScript compatibility

Keep `typescript` on 6.0.3 while the toolchain requires the JavaScript compiler API. SvelteKit 3.5
and `svelte-check` 4.8.1 declare TypeScript `^6.0.0 || ^7.1.0`, while `typescript-eslint` 8.76.0
still requires TypeScript `<6.1.0`.

TypeScript 7.0 uses the native compiler and does not expose the API these tools need. Microsoft
expects a new API in TypeScript 7.1; the tooling must then adopt it and publish compatible releases.
Track [Svelte tooling support](https://github.com/sveltejs/language-tools/issues/3063) and
[typescript-eslint support](https://github.com/typescript-eslint/typescript-eslint/issues/10940).
The [typescript-eslint native backend](https://github.com/typescript-eslint/typescript-eslint/pull/12803)
is still a draft. Svelte's [content mapper](https://github.com/sveltejs/language-tools/pull/3111)
is also unreleased and focuses on editor support, with `svelte-check` integration to follow.
Svelte's optional `--tsgo` modes can run TypeScript 7 alongside TypeScript 6 through an npm alias,
but still require TypeScript 6 and do not make it safe to replace the project's dependency.
The [package-import resolution fix](https://github.com/sveltejs/language-tools/pull/3143) also affects
this app's `#lib/*.svelte` imports under `--tsgo` and `--incremental`.
See the [Svelte check documentation](https://github.com/sveltejs/language-tools/tree/master/packages/svelte-check#typescript-7-supports)
and [TypeScript 7 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/).

### Dependency updates and CI

Dependabot checks npm dependencies and GitHub Actions weekly, grouping routine minor and patch
updates. These updates can auto-merge after the required `Verify` check passes.
SvelteKit and the Cloudflare adapter are grouped separately and require manual review because
their APIs and Cloudflare binding access must stay compatible.

CI uses `actions/checkout@v7`, `pnpm/action-setup@v6`, and `actions/setup-node@v7` on GitHub-hosted
Ubuntu runners, reading Node.js 24.22.0 from `.node-version` and pnpm 12.30.1 from
`packageManager` in `package.json`.

CI runs lint, type checks, unit tests, and a production build for pushes and pull requests targeting
both `dev` and `main`. Browser suites remain separate commands for checking navigation and the
book-club workflows before a release.

### CV PDF

The downloadable CV PDF is generated from the `/cv` page with Playwright:

```bash
pnpm cv:pdf
```

Run `pnpm hooks:install` once per clone to enable the pre-commit hook that regenerates and stages the
PDF when CV source files change. The generated file is committed and deployed with the site. If
Chromium is missing, install it with `pnpm exec playwright install chromium`.

### Theme

The main site follows the operating system theme on a first visit and updates when the system
theme changes until an explicit preference is chosen. The navigation theme switch stores an
explicit `light` or `dark` choice in both `localStorage` and a `theme` cookie so server rendering
applies the saved theme from the first byte without a flash on reload. Fixed-palette routes
(`/silly`, `/bookclub`, and `/streaming`) stay in light mode across both full page loads and
client-side navigation; `/silly` also includes an opt-in analogue-horror broadcast mode stored
separately in `localStorage`. Printed pages fall back to light styling, and the CV PDF is always
generated in light mode.

### Updating

Update using:

- pnpm update
- pnpm outdated
- pnpx sv migrate
- pnpm update --interactive --latest
- pnpm install
- pnpm dev

### Developing

start a development server:

```bash
pnpm dev

# or start the server and open the app in a new browser tab
pnpm dev -- --open
```

The private book-club route has a local-only preview entry point. Apply the D1 migrations once, run
the dev server, and open `/bookclub/login`; the development page includes an `OPEN LOCAL PREVIEW`
link that creates a local admin session without contacting Turnstile. This route is unavailable in
production builds.

```bash
pnpm exec cf d1 migrations apply 17f73704-9818-4f07-a92b-d52caab3ab53 --local
pnpm dev
```

### Book-club reading workflow

On the private `/bookclub` homepage, an admin opens a poll, closes suggestions, and selects
**SPIN NEXT BOOK**. The saved winner appears as **UPCOMING BOOK** in the club bulletin so members
can get a copy while continuing the current book. The draw replay remains available.

If an upcoming selection cannot go ahead, an admin opens **REPLAY UPCOMING DRAW**, expands
**ADMIN: REROLL UPCOMING BOOK**, enters a reason, and selects **RESPIN BOOK**. The replacement is
saved immediately. Members can see the rejected titles and reasons in the replay's reroll history,
and chat announces the replacement. Rerolls are unavailable once the book starts. Rejected books,
including matching suggestions from other members, stay out of further rerolls of that poll.

The member whose ticket wins sits out the next two draws from separate polls. Their suggestions
remain editable and carry forward as usual, but they are excluded from the eligible wheel tickets
until the cooldown expires. Existing draw history counts toward the cooldown. Rerolling the same
poll does not consume another cooldown draw; only its final winner receives the cooldown.
Saved replays retain the eligible ticket pool used for that result.

If no eligible suggestions remain, the draw stops. An admin can select **REOPEN SUGGESTIONS** to
collect suggestions from eligible members, then close the poll again. Failed draws and reopened
polls do not advance cooldowns. A club needs at least three participating submitters to keep
drawing under this rule. A reroll with no eligible alternatives also stops and keeps the saved book.

When the club is ready, an admin selects **START THIS BOOK** in the bulletin. This starts the
upcoming book and moves the previous current book into the archive, where members can review it.
Every book requires this explicit start, including the first one. Drawing or replaying a result
never advances the reading schedule.

The draw wheel automatically replays silently. Enable **SOUND FX** in the sidebar to replay with a
tick as each ticket passes the pointer and a short victory fanfare on landing. The same toggle
controls chat message tones and arrival dings, stops effects immediately when turned off, and is
saved in the browser. Audio is synthesized in the browser without downloading sound files.
Reduced-motion mode shows the result immediately and plays only the fanfare when sound effects are
enabled.

Only one upcoming book can wait at a time. A new suggestion poll can open while it waits, carrying
forward the unselected suggestions, but another draw must wait until the upcoming book starts.
The admin book-poll list labels upcoming, current, and archived books separately. Deleting an
upcoming poll removes that selection without advancing the current book.

Apply `migrations/0011_bookclub_upcoming_book.sql` before deploying this workflow. Existing current
and archived books keep their reading dates; the migration enforces a single upcoming selection.
Apply `migrations/0012_bookclub_rerolls.sql` before deploying rerolls and cooldowns. It adds saved
ticket pools and reroll history without changing existing books or reading dates.

### Site content

The main site's editable copy lives in `src/content`. Markdown bodies hold the prose, while short
frontmatter blocks provide titles, summaries, dates, and draft status used automatically by the
site's layouts and indexes.

Detail pages under `/work` and `/education` also display automatic **Mentioned by** backlinks
derived at build time from internal Markdown links and homepage project links, alongside any manual
`related` paths declared in frontmatter. The content test suite checks that internal links in
main-site Markdown resolve to valid targets without leaking draft routes or using absolute
same-origin URLs, and the public browser suite verifies rendered links and static assets return 200.

Blog posts live in `src/content/blog` as Markdown files with `publishedAt` dates and optional
`topics`. While no post has `status: published`, `/blog` remains hidden from navigation,
`sitemap.xml`, and production requests while remaining previewable locally in development. Publishing
a post automatically enables `/blog`, `/blog/[slug]`, the `Blog` navigation link, sitemap entries,
and the `/blog/rss.xml` feed.

The Soorati Lab internship overview lives in `src/content/experience/research-internship.md`.
Its companion case study is `src/content/projects/go2-lidar-perception.md`, published at
`/work/go2-lidar-perception` and featured automatically on the homepage. Keep experiment dates and
the distinction between hardware tests, recorded replay, simulation, and future work when updating
these entries.

The final A1 research poster is served from `static/documents/go2-lidar-poster.pdf`. Its readable
web equivalent at `/work/go2-lidar-perception/poster` uses `src/content/pages/go2-poster.md`.
Keep the PDF and text equivalent in sync when replacing the poster. The PDF contains selectable
text but is not structurally tagged, so the web version provides a linear reading order and
descriptions of the visual material.

The cell-migration case study lives in `src/content/projects/cell-migration-segmentation.md` and is
associated with COMP3200 through `moduleCode`. It appears in selected work and the module's related
projects. Its results figure uses the aggregate means from dissertation Table 5.1, with an HTML
table alongside it; no microscopy frames are embedded in the page.
The page links to the MIT-licensed backend at
[Cell Migration Framework](https://github.com/Strawma/cell-migration-framework); the API example
uses that package's `cell_segmentation` import.

To regenerate that SVG, use Python with Matplotlib installed, then format the result:

```bash
python scripts/plot-cell-segmentation.py
pnpm exec prettier --parser html --write static/images/projects/cell-migration/dice-by-clip.svg
```

Keep the plotted values and the case study's table aligned when correcting an experiment result.
The chart is committed as a static asset, so normal site builds do not require Python or Matplotlib.

### Media and downloadable documents

Keep small, approved final PDFs and web-sized images in `static`, using descriptive filenames and
links from the relevant content entry. Files in `static` are publicly served even when the entry
that references them is a draft. Store source recordings, unapproved material, large originals,
and intermediate report builds outside the public asset tree.

Optimise assets before committing them. Binary revisions remain in Git history, so keep final
exports rather than every rendering of a report or animation. A short MP4 or WebM clip is usually
more suitable than a large animated GIF; provide a poster image, playback controls, and a text
description, with captions for spoken content. Avoid automatically playing motion for visitors
who request reduced motion.

The current poster is small enough for regular Git. Use separate media storage for large videos
or growing collections; Git LFS is another option when versioning large binaries is necessary,
but requires checking build support and storage/bandwidth quotas. Cloudflare Workers Static Assets
limits each deployed asset to [25 MiB](https://developers.cloudflare.com/workers/static-assets/limits/).

The deliberately retro `/silly` section also contains a fictional biography at
`/silly/who-is-ramis-bhatty`. It is a regular public page, linked from the silly homepage and served
with the same visible HTML to visitors and crawlers. Its copy and metadata live in
`src/content/pages/who-is-ramis-bhatty.md`; the route component only supplies the retro presentation.

Crawler discovery files are generated at `/sitemap.xml` and `/robots.txt`. The sitemap includes
published content and indexable public sections, while excluding drafts and utility routes carrying
`noindex` metadata. The canonical production origin is configured in `src/lib/data/config.ts`.

Main-site routes share `src/lib/seo.ts` and `PageMeta.svelte` for page titles, descriptions,
Open Graph tags, Twitter cards, and `noindex` handling on draft previews, while the root layout
emits normalized canonical URLs on non-error responses. Unmatched routes and thrown HTTP errors
render `src/routes/+error.svelte` inside the shared `MainShell` with recovery links, `noindex,
nofollow` metadata, and fixed-palette isolation for `/silly`, `/bookclub`, and `/streaming`. External
links on the main site open in the same tab by default, carry `rel="external"` in route templates,
and show a quiet on-screen `↗` indicator that is omitted in print.

### Building

To create a production version of your app:

```bash
pnpm build
```

You can preview the production build with `pnpm preview`.

Run the book-club test suite against an isolated local D1 database with:

```bash
pnpm test
```

Run the browser-level book-club smoke tests with:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

For faster iteration, the browser suites can be run separately:

```bash
pnpm test:e2e:public
pnpm test:e2e:bookclub
```

The public suite starts the local app without touching D1. It checks public routes, metadata,
navigation hierarchy, responsive overflow, draft pages, runtime errors, and accessibility. The
book-club suite starts its own server on port 5174 and applies D1 migrations to a fresh temporary
database for each run. It checks chat, suggestions, reviews, and the draw-to-start workflow, then
removes its temporary database and session file. It never uses production credentials, the remote
D1 database, or the local preview database. `BOOKCLUB_E2E_PERSIST_DIR` is supplied by the browser-test
configuration to keep Wrangler setup and the test server on the same temporary storage.
On Debian or Ubuntu, install Chromium's system dependencies once with `pnpm exec playwright
install-deps chromium` if the browser cannot launch.
Run `pnpm test:e2e` separately from `pnpm test` because both test commands use local worker/database
resources and can contend when started at the same time.

When book-club schema changes are added, apply any pending append-only migrations to the remote D1
database before deploying the corresponding application code:

```bash
pnpm exec cf d1 migrations apply 17f73704-9818-4f07-a92b-d52caab3ab53
```

### Cloudflare Workers

The site deploys to Cloudflare Workers with Static Assets using `@sveltejs/adapter-cloudflare` 10,
`cloudflare.config.ts`, the Cloudflare CLI (`cf`), and Workers Builds. `.node-version` selects the
tested Node.js 24.22.0 release shared across CI and Workers Builds (Node.js 22.19 or newer is
required by `cf`).

- Production build command: `pnpm run build` (emits Cloudflare Build Output under
  `.cloudflare/output/v1/`).
- Production deploy command: `pnpm exec cf deploy --prebuilt` (or `pnpm exec cf deploy`; deploys
  `ramisbhatty-com` with the `BOOKCLUB_DB` D1 binding and `workersDev: false` /
  `previewUrls: false`).
- Preview build and deploy: `CLOUDFLARE_PREVIEW_BUILD=true pnpm run build` followed by
  `pnpm exec cf previews deploy --prebuilt --mode production` (targets `ramisbhatty-com-preview`
  without `BOOKCLUB_DB` so preview deployments stay isolated from production D1).
- Local built-Worker preview: `pnpm build && pnpm preview`.
- Store `TURNSTILE_SECRET_KEY` as an encrypted Worker secret on `ramisbhatty-com`.
- Leave `NODE_VERSION` and `PNPM_VERSION` unset in Workers Builds so `.node-version` and
  `packageManager` in `package.json` stay the single source of truth, and keep `pnpm-lock.yaml`
  committed.
