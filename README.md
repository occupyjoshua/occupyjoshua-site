# occupyjoshua-site

Personal site: portfolio hub + blog. Look taken from the @occupyjoshua X profile
(lime #c1fd05, violet #3e01fe, black, Press Start 2P + Space Grotesk, `+` marks, the bust).

`npm run build` regenerates everything below; `npm run serve` builds and serves at http://localhost:8080.
The build stamps `assets/style.css` and `assets/previews.js` links with `?v=<content hash>`, so changes show without a hard reload.

- Three pages, with a site bar (`0:home 1:work 2:writing`) pinned to the bottom of every page:
  - `index.html` — Home: headline, masthead, featured project and pinned post, footer. Hand-edited, except
    the blocks between `<!-- spot:start/end -->` (featured project, `FEATURED` in `build.js`) and
    `<!-- pinned:start/end -->` (first pinned post), which the build writes. Its footer (a Marathon-style hairline grid: Elsewhere and site links, quote, name, legal line) is copied onto every
    other page, and its site bar is synced from `bar()` in `build.js`.
  - `projects/index.html` — Work: one row per project. Generated.
  - `blog/index.html` — Writing: every post with an excerpt. Generated.
- `work/*.md` — one per project. Frontmatter: `title`, `summary`, `poster`, `loop` (files in
  `assets/media/`), optional `tag`, `order`. Body becomes `projects/<slug>.html`; the card goes on the Work page.
  Card loops play on hover (mouse) or while in view (touch); off with reduced motion (`assets/previews.js`).
  Optional `live:` (space-separated page URLs) makes the card load one at random, running, instead of
  the loop; the Bible ASCII card uses it to show a live book with its HUD hidden.
- `posts/*.md` — posts written here. Frontmatter: `title`, `date: YYYY-MM-DD`, optional `draft: true`.
  Optional `x:` (the post's x.com URL) sets the canonical link and adds an "also on X" note; the three
  X Articles (Pride, Christian Rage Bait, Spiritual Malaise of LA) were copied in this way on 2026-11-16,
  covers saved as `assets/media/x-<slug>.jpg`. Scripture quotes go in KJV: when copying a post in, swap any
  other translation's wording for KJV and label it (KJV); the author's own words stay unchanged.
- Substack (occupyjoshua.substack.com) — the build fetches `/feed` and writes each post's full
  text to `blog/<slug>.html` with a canonical link and links back to Substack. The last good
  feed is cached in `substack.json`, used when offline. The feed holds only the latest ~20 posts.
- Pinned posts: `PINNED` slugs at the top of `build.js` list first (now `pride`).
- `bible/` — copy of the bible-ascii site (committed files, minus demo/, tools, sources), embedded live on
  the Bible ASCII page. Refresh with `npm run sync:bible` after changing ~/Projects/bible-ascii.
- `projects/`, `blog/` — generated; don't edit.
- `assets/media/` — preview clips and stills, cut with ffmpeg from:
  Droplet `~/Projects/Godot/droplet/build/trailer/droplet_trailer_16x9.mp4`;
  Contrition `~/Projects/Contrition/docs/review/art_woodcut960s_*` (woodcut trial, 2026-11-10);
  Bible ASCII `bible/<book>/poster.jpg` (thumbs + card loop).
- Home, Work and Writing (`body.pieta`): the X banner look. Each section has its own duotone statue cut out
  with a Pietà onyx-vein smoke aura (`assets/hero/pieta-statue.webp` on Home, `good-shepherd-statue.webp` on
  Work and project pages, `st-paul-statue.webp` on Writing and post pages — set via `--statue` in `build.js`),
  standing vivid on the right of a calm dark-violet wall with all text in one column on the left. The statue
  stands in the same place at the top of every page and scrolls with it; the profile picture is on Home only.
  On phones the column takes the width and the statue dims behind it. Post and project pages use it too, the
  article in the column. Wall, dot screen and dimming are CSS; statues and grain (`assets/hero/grain.png`) are
  copied from `~/Projects/occupy/occupy-banner/out/site/` (`make.sh` for Pietà, `process-still.sh` for Nano Banana stills).
- `assets/bust.webp` — cropped from `~/Pictures/Occupy Profile Picture.png`.

Hosting: live at https://joshua.occupy.network since 2026-11. GitHub Pages serves the root of `main` in the
public repo occupyjoshua/occupyjoshua-site as-is (`CNAME`, HTTPS enforced). Pages does no build step: run
`npm run build`, then commit and push the generated `projects/`, `blog/`, `index.html` with the change.
The repo is public (free Pages needs that), so `bible/` text and the project media are public too.
DNS: `CNAME  joshua  occupyjoshua.github.io` at the occupy.network registrar (Workspace mail records untouched).
