# ANet Card landing page

Static page in English, French and Spanish, built by `build.mjs` (Node 22, no framework). `BRIEF.md` is binding.
The page is complete without WebGL and without JavaScript: text, pictures, posters and the form are plain HTML;
scripts add the keys, the display and the live card.

## Build

```
npm install --ignore-scripts && npm rebuild esbuild    # pinned versions, see package.json
node build.mjs                                        # all languages of config.json -> dist/
node build.mjs --lang=en --fast                       # one language, fewer image widths (development)
BASE=/ANetCardPCB/card/ node build.mjs                # base path of the published site (default "/"): a release build
node build.mjs --release                              # release build at "/" (refuses placeholders, see below)
BASE=/ANetCardPCB/card/ node build.mjs --draft        # the public base path without the release checks (tests)
BASE=/ANetCardPCB/card/ node test/check.mjs           # the checks must be told the same base path
node build.mjs --serve=8080                           # build, then serve dist/ on 127.0.0.1 under BASE
node test/check.mjs [--lang=en] [--quick] [--widths=390,1280] [--posters] [--no-scene] [--verbose]   # Playwright checks (brief, section 8)
node tools/posters.mjs [hero kindred ...]             # posters from the live scene's own Studio -> src/assets/img/
FILM_DIR=<dir> node build.mjs                         # the web files of the film from another folder (default src/assets/film)
POSTER_DIR=<dir> node build.mjs                       # posters from another folder first (development)
```

`test/check.mjs` covers three languages, widths 320 to 1920 (and the bar at 21 widths from 320 to 1023 px: nothing
runs out of the window, the call keeps a visible word and its full name), mouse, touch, keyboard, reduced motion, no
WebGL, no JavaScript, a slow (4G) start, and the live card (its size in the opening, complete while A is held, the
request, Kindred, the open view, colours, idle, the poster against the first frame). With `?poster` in the address the
page keeps its still pictures; the opening while A is held, the beats, the panels by keyboard, the picture beside the
form and the film are checked in that mode, because it is quick; so are the posters: the frame of the pose stands in the
middle of its area and the drawn display lies on the display of the picture, also after the window has changed its size.
No text of the page may be missing at any width or without scripts, except the forms that replace each other (`alternates`
in the test). The form is checked against a stand-in for the list service that asks for every message twice. The company's name and
address must stand in the foot and in the privacy notice, each part of the address in one line. Two checks read files: the share
picture's address, and that no file of this folder names a folder of the machine it was made on. `CHROME=<path>` names the browser; default is the newest headless
shell that Playwright has installed. On a host without GPU the live card runs in software: the full run then takes
more than an hour and its frame times mean nothing; `--quick` (390 and 1280) and `--no-scene` are faster, and
`--posters` leaves the live card out altogether (all languages at three widths in about ten minutes).

The first full build encodes every picture in AVIF, WebP and JPEG (about 7 minutes on this host, 8 threads);
the results are cached in `.cache/img/`, and later builds take about 13 seconds. `--fast` uses two widths and quick
encoders.

Output: `dist/<lang>/index.html`, `dist/<lang>/privacy/`, `dist/<lang>/list/<state>/` (answers of the list service
for plain forms), `dist/index.html` (default language), `dist/404.html`, `dist/sitemap.xml`, `dist/robots.txt`,
`dist/licenses.txt`, `dist/assets/` (hashed names). CSS and the boot script are inlined into each page; fonts, scripts, pictures and models
are files. Every URL carries `BASE`, so the same build works at any path; absolute URLs (canonical, `hreflang`,
Open Graph, sitemap) use `config.json` -> `site.origin` + `BASE`.

The build fails on:

- a missing text key, or a key that is missing in one language and present in another;
- an unknown key: a text in the copy that has no place on any page;
- a text longer than its place (the number after each key in `src/template/*.mjs` is the room the layout gives it);
- a placeholder it cannot fill, a link to an unknown target, a character outside the font subset;
- a budget overrun (`config.json` -> `budgets`, counted as transferred bytes: gzip for text, raw for pictures and fonts);
- in a release build, a consent text (`form.consent`) that changed while `config.json` -> `form.consentVersion` stayed
  the same (`consent-lock.json` keeps the SHA-256 of every released version's texts; preview builds warn). Every
  build writes `dist/consent/<version>.json` with the texts and their hashes, for the list service to store with each
  address;
- in a release build (`--release`, or any `BASE` other than `/`): a company name, address or email in `config.json`
  that is still a `[placeholder]`; without a `form.endpoint` the list is kept by mail (see "Form"), which needs a real email.
  Preview builds show neutral stand-ins for name and email in
  the page's language (FR « [Raison sociale] », ES «[Razón social]»). An address that is still a placeholder is shown
  nowhere: its line in the foot is left out, and on the privacy page the comma before it goes too.

Warnings (not failures): placeholder pictures or posters in use; the film's files not there; French texts with a plain
space where French typography wants a no-break space.

## Files

| Path | What |
|---|---|
| `server/` | the waiting list, and `server/deploy/`: scripts that put page and list on one Linux host (`server/README.md`, section 3.1) |
| `config.json` | site origin and languages; company name, address (one string for all languages), email; form endpoint and consent version; links; budgets |
| `build.mjs` | the build |
| `src/template/page.mjs` | the landing page, one function per section |
| `src/template/shell.mjs`, `small.mjs`, `parts.mjs` | head, bar, foot; privacy, list answers, 404; the key, slot tag, diary entry, state tag, picture |
| `src/styles/*.css` | design system: `tokens` (colours, type, space, motion), `base`, `type`, `keys` (A, B, the pill, the cross key), `notebook` (diary lines, the ruled page), `layout` (bar, bands, stage areas, foot), `sections` |
| `src/js/boot.js` | inlined into `<head>`: marks scripts and reduced motion |
| `src/js/main.js` | the page keys, the bar, the states of the opening and of the beats, colours, the film's cover, poster displays, start of the scene |
| `src/js/screen.js` | the display: wraps `launch/studio/ui/screens.js` (copied at build time), draws the two Kindred design pages |
| `src/js/sound.js` | key clicks and the four-note mark, Web Audio, on from the start (heard after the first press) |
| `src/js/form.js` | the waiting list form, enhanced |
| `src/assets/fonts/` | Inter (variable, wght 400-850, opsz 14-32) and Fusion Pixel 12, subset by `subset.py`; OFL texts beside them |
| `src/copy/` | texts: `<lang>.json`, `meta-<lang>.json`, `privacy-<lang>.json`, `mail-<lang>.json` (`pages` only is used here); `KEYS.md`: where each key stands and how long it may be |
| `src/assets/img/` | pictures and posters (see below); `src/assets/film/`: the web files of the film, when they are there |
| `src/assets/models/`, `src/js/scene/` | the live card |
| `tools/` | the models (`export_models.py`, `optimise.mjs`), the numbers of the light (`studio_light.py`), the posters (`posters.mjs`, `poster-page.js`) |
| `test/check.mjs` | Playwright checks |

## Copy

Links in texts are `[text](key)`; keys: `links.board`, `links.firmware`, `links.case`, `links.licence` (from
`config.json`), `links.privacy`, `links.home`, `links.form` (made per language), `company.email` (a `mailto:` link, plain
text while the email is a placeholder). Emphasis is `*text*`. `{company_name}`, `{company_address}`,
`{company_email}` are filled from `config.json`; `{email}`, `{title}` and the other runtime placeholders of
`a11y.live.*` and `form.states.*` are filled by the scripts. Links to GitHub get the visually hidden `a11y.external`,
unless their sentence names GitHub already. The card's display is drawn in English on every page (brief, section 5):
the scripts get the display's strings from the English copy (`data.display`); the texts beside the card stay in the
reader's language. Optional key: `a11y.live.later` (announced when B puts the request off).

Three typographic rules are applied by the build and need nothing in the texts: `bind()` (`parts.mjs`) keeps one-letter words,
and words of one or two letters that begin a sentence, with the word after them, a title with its name (Mrs., Mme, doña), the
key names A and B with the word before them, and the product's name in one piece; `sentences()` sets the sentences of
`asks.lead` on lines of their own where there is room; `md()` (`build.mjs`) puts every word with a hyphen and the name of the
licence into `<span class="nb">`, so that no line ends inside them.

Every character must be in the font subset; to add one, extend `TEXT` in `src/assets/fonts/subset.py` and run it:

```
PYTHONPATH=<fontTools and brotli> python3 src/assets/fonts/subset.py <Inter.ttf> <fusion-pixel-12px-proportional-latin.ttf>
```

## Design system in short

- **Grounds** are full-width bands (`.band--paper`, `--lilac`, `--smoke`, `--night`, and `--sweep`). Each band sets its inks
  (`--fg`, `--fg-soft`, `--rule`, `--link`, `--focus`, `--groove`); components only read them. The bar takes the ground of
  the band under it. The colours are those of the four stills (`tokens.css`). `band--sweep` is the studio: wall, the fold
  where the wall meets the floor behind the card, floor, paper again at the foot; `--stand-y`, the height in px at which the
  card stands in the band, is written by the scene, and `--stand` is the same height by CSS alone. Berry `#87304A` is the only
  accent (links, focus, the light of a choice); on night and smoke, links and focus are paper or ink because berry does not
  reach 3:1 there. The area of the gesture carries the same sweep from 1024 px on (`.pin--sweep`): the studio stands still with
  the card while the words pass, and ends in paper above and below.
- **Type**: Inter only, optical size automatic (Inter Display at headline sizes). Headlines 760-780, tracking -0.036 to
  -0.042 em, growing with the window (`--fs-h1` 52, 88 and 128 px at 390, 1280 and 1920; `--fs-h2` 41, 60, 88; `--fs-word` 52,
  78, 114); text 430 at 17-21 px; nothing under 16 px except the label on generated pictures (13 px) and the pixel slot tags
  (Fusion Pixel at exactly 12 px). `parts.headline()` moves a headline by the side bearing of its first letter (`hang()`),
  so that it stands optically on the edge of the text below. Figures are tabular; the subset keeps tabular forms for
  the ten figures only, so spaces and punctuation stay proportional.
- **Grid** (`layout.css`): `.grid`, twelve columns with named lines between margins of five percent, up to a page of 1920 px;
  `full-start` and `full-end` are the edges of the window. Column n lies between the lines n + 1 and n + 2. Text begins on the
  lines of columns 1, 6, 7 and 8 and of the thirds.
- **The A key** (`parts.key`): a matte berry cap 2 px proud in a groove of the ground, the label beside it; the cap goes
  down 2 px on `:active`, on `.is-down` (pointer and touch, set by main.js) and while Space or Enter is held. Sizes
  `sm` (bar), `md` (form), `lg` (opening). B is the same key with `letter: 'B'`. The sound switch and the start of the film
  are grey pill keys; the cross key answers left and right. All keys are lit like the card, from the upper right.
- **Diary lines** (`parts.entry`): the save slot tag, a title, the line. **The sheet** (`.sheet`): paper with its own soft
  shadow, ruled; every line of text sits on a rule. It carries the page that the gesture leaves and the sample note of Kindred.
- **The panels** (`.panel`, four colours): the label of a radio button is a whole photograph; the chosen one lights its small
  window in berry; the focus ring stands inside the picture. In windows of 8:5 and wider all four stand in one view under the bar:
  each still has the height of its panel, the studio runs on to its right in the colours of the still's right edge, and name and
  line stand there, beside the card. In other windows name and line stand on the floor under the still.
- **Motion**: 60 ms down and 160 ms up for keys, 150-400 ms ease-out elsewhere, no scroll effects on text. Reduced motion
  switches transitions off and keeps the posters.
- **The opening** has three states, classes on `#top` set by main.js: `is-held` from the press on A until the line is written
  and the card goes back (headline, lead, price and the small line are faded out), `is-writing` from the release on, `is-written`
  once a line stands in the place of the lead. As long as `is-held` stands, the root has the class `is-hushed`: the room goes
  quiet (`--hush` over the opening and the bar, both measured on the window) and the light of the room on the card steps back
  with it (`env` of the pose `hold`), so that the lights and the display are what shines. The words come back when the card, on
  its way home, has left their place. A key that is held before main.js has arrived counts from then on. In the
  section of the gesture, `data-step` on the section and `is-active` on the beat say which beat the card shows.

## Stage areas and the scene

One canvas for the whole page: `#stage` (fixed, full window, above the content, no pointer events). The scene appends
its canvas there and draws the card for the current **stage area**:

```html
<figure class="slot slot--hero" data-stage="hero" data-bleed id="stage-hero"> … poster <picture> … </figure>
```

| `data-stage` (pose) | Section | Steps (`data-stage-step` inside the section) | Notes |
|---|---|---|---|
| `hero` | opening | | hold A: the key goes down, lights, talk page, clock; on release the record page is typed. While A is held the card is framed in `[data-stage-hold]` of the same band |
| `gesture` | hold, talk, let go | `hold`, `talk`, `letgo`, `page` | the display follows the step; the area is sticky beside (phones: above) the words |
| `asks` | the agent's request | | the area is focusable (`data-card-focus`); arrows choose, A or Enter confirms, B or Escape is later. From 1024 px the reader's keys stand under the keys of the card (`.demo`: 26.1, 68.8 and 79.5 % of the frame) |
| `kindred` | two cards meet | | the pair lies across the window; two displays: `api.display` (card 1) and `api.display2()` (card 2) show the Kindred design pages |
| `privacy` | night ground | | the upper edge with the microSD card half out (`sd: 1`); display dark |
| `inside` | the card opens | `front`, `keys`, `pads`, `board`, `battery`, `back` | from 1024 px across the window above the text: the card opens as the area rises into view, every part named on the picture; the parts list stands under the text as a strip of six columns, with or without the live card. On phones sticky, one part per step |

The four colours and the form have no area: they show photographs. The chosen colour (`input[name=colour]`: `cream`,
`two-tone`, `lilac-grey`, `smoke`) changes the live card of the other sections. The scene works with any subset of the areas.

Geometry, set by CSS: an area is the rectangle in which the 4:3 frame of the pose is fitted, the largest that fits, centred.
Its width is `--w` of the section (`sections.css`), chosen so that the card, not the frame, has its place on the grid; the
frame may stand partly outside the window. With `data-bleed` the drawing is not cut at the area: card and shadow run on to
the edges of the band, below the bar (`[data-bar]`). `[data-stage-hold]` is the first screen above the key; in a window wider
than 17:10 it stands beside the key and has the whole height, because above the key the held card would be smaller than at rest.
In short windows (under 34 em: zoom, phone landscape) nothing is sticky, and focused controls keep clear of sticky areas
(`scroll-margin-top`). A short window that is at least 40 em wide (a phone held sideways, a laptop at 200 per cent) has the
opening and the gesture in two columns, words and card side by side, so that the card is in view while A is held. Under 17 em
of height (400 per cent) the bar goes with the page.

When the live card covers an area, the scene sets `data-live` on it: its poster fades out under the same picture. Without
it the poster is there again at once (lost context, error, the card gone to another area).

**Entry point**: `src/js/scene/index.js` exports `async function start(api)`. main.js imports it after the first paint
(double rAF, then idle) when WebGL2 exists and the reader did not ask for reduced motion. Without that file the build
uses a stub and the posters stay. `api`:

| Member | |
|---|---|
| `slots()` | the stage areas (`[data-stage]`) |
| `stage()` | `{ slot, pose, step }` of the current area (also the event `stage`) |
| `display` | the display: `canvas` (640 x 344, 2x of 320 x 172, sRGB), `on(fn)` called after each redraw, `version` |
| `display2()` | the second card's display (Kindred), or null until that section was reached |
| `model` | the card model (`src/js/scene/display.js`): section, step, lights, level, Kindred phase |
| `press(key, down)` | a key pressed on the 3D card (raycast): `a`, `b`, `left`, `right`, `up`, `down`; runs the same logic as the page keys |
| `on(type, fn)` | events below; returns an unsubscribe function |
| `colour()`, `lights()`, `still` | current colourway, light mode, reduced motion |
| `live()` | call after the first frame is drawn: the stage gets its label (`a11y.canvas`) and the poster displays are removed |
| `fail()` | call on a fatal error: posters come back |
| `say(text)` | write to the live region of the display |

Events (also on `window` as `anet:<type>`, `event.detail`): `stage` `{ slot, pose, step }`; `key` `{ key, down, source }`
(animate the 3D key); `lights` `{ mode: 'off' | 'listen' | 'request' | 'kindred', level }`; `colour` `{ colour }`;
`sound` `{ on }`; `zoom` `{ on }` while A is held in the opening and until its line is written; `display`
`{ which: 2, canvas, screen }` when the second display exists; `written` `{ line }` after a diary line; `kindred` `{ phase: 'apart' | 'touch' | 'code' | 'pressed' | 'one' }`.

Assets imported by the scene go through esbuild's file loader and get hashed names:
`import caseUrl from '../../assets/models/case.glb'` gives a URL string. The board's URL is in a chunk of its own
(`board-url.js`), so `board.glb` is fetched only for the open view and Smoke. three.js is in `package.json` (0.188.0).

### The scene files

| File | |
|---|---|
| `src/js/scene/display.js` | the card model, imported by main.js (works with and without WebGL): which firmware page the display shows for each section, step and key; the lights; the opening's hold A (talk page with a moving level and a running clock, then the record page typed on the display and beside the card); the request (cross key chooses, A confirms, B later, Deny first); the Kindred phases; the live region |
| `src/js/scene/stage.js` | `Studio` (renderer, light, card, shadow, framing; also used by `tools/posters.mjs`) and `Stage` (the page: areas, poses, springs, visibility, the open view's labels, keys of the 3D card under the pointer) |
| `src/js/scene/light.js` | the light of the colour stills: the lamp, the room as a small table, the tone curve |
| `src/js/scene/floor.js` | the shadow that the card casts on the floor |
| `src/js/scene/two.js` | Kindred: the cards lie on the table; the second comes in from the far side, turned half round, and they touch upper edge to upper edge; the lights run over (along card 1, then back along card 2), 7316 on both, both A keys, the two halves of the smiley at the upper edges of the displays become one face across the seam |
| `src/js/scene/card.js`, `materials.js` | the card, its moving parts and its materials. `case.glb` holds what is seen of the closed card, with a dark block in place of its inside; `board.glb` holds what the open view and Smoke show besides |
| `src/js/scene/spring.js` | a critically damped spring, exact for any time step |

Rules the stage keeps:

- **One canvas** (`#stage canvas`), fixed over the window below the bar, transparent, no pointer events. The studio behind
  the card is the CSS of the band; the scene draws the card and its shadow only, and writes `--stand-y` on every band with an
  area, so that wall and floor meet behind the card. Areas are separate: the card is in the one with most on screen, already
  in its pose; the others show their posters.
- **Framing**: every pose is set in a 4:3 frame (the poster's). Poses: `POSES` in `stage.js`. While A is held the opening's
  frame grows into `[data-stage-hold]`; the card stays complete in it.
- **Motion**: the pose follows with critically damped springs (5.2 rad/s), the keys with fast ones (55 down, 32 up),
  the lights with 16 to 30. The frame follows the scroll exactly. No spin, no idle motion, no cursor effects.
- **Render on demand**: the loop runs only while something moves (springs, the talk page's level, the colour change,
  a display redraw); it stops when nothing moves, when no area is on screen and when the tab is hidden. A lost WebGL
  context or an error calls `api.fail()`: the posters come back.
- **Light and material**: the live card stands in the light of the four stills (`launch/studio/blender/colour_stills.py`).
  One lamp with a shadow map, a room of 48 x 24 cells measured in the same scene, the tone curve of the stills as a closed
  formula, base colours and roughness from the script; the shadow on the floor is computed for the same lamp and room. The
  shadow map and the floor are drawn again only when something has moved. Smoke uses transmission at half resolution. The numbers
  in `light.js` come from `tools/studio_light.py` (Blender, headless): `room` measures the lamp and the room, `curve` fits the
  tone curve.
- **Pixels**: device pixel ratio up to 2; a screen with a ratio below 1.5 is drawn with 1.5 pixels to each of its own, except
  by a software renderer. At most 4 million pixels with native MSAA, 5.2 million without. The display texture is not tone mapped.
- `?debug` in the URL exposes the stage as `window.__anetStage` for `test/check.mjs`; `?poster` keeps the still pictures.

## Pictures and posters

`src/assets/img/<name>.(png|jpg|webp)`: masters, about 2000 px wide. The build makes AVIF, WebP and JPEG in several
widths (cached in `.cache/img/`) and writes `<picture>` with `srcset`. Until a master exists, a neutral placeholder of
the same size stands in, and the build warns. Everything below the first view is loaded lazily.

- **Life pictures**, 3:2: `life-bread`, `life-train`, `life-bicycle`, `life-night`, `life-friends`, `life-rain` (in this
  order, one per scene of `life.scenes`), `hands`, `palm`. `page.mjs` names the ones shown: `OPENER` (bread, only as long as the
  film is not there) and `SCENE` (bicycle nine columns wide, rain tall, train beside it); the build encodes only those.
  The label "AI-generated scene, product is a 3D rendering" (`life.pictureLabel`) is set in HTML at the top right of
  each picture, so it is translated; do not bake it in. The build also writes the record of generated content into the files
  of these pictures and of the film's covers (XMP: `TC260:AIGC` after GB 45438-2025, and the IPTC source type
  `compositeWithTrainedAlgorithmicMedia`), with the text of `launch/media/index.py`. Renderings of the product carry none. On phones each picture is cropped to 4:5 around its
  people (`sections.css`, per picture), so the label stays off the faces.
  The card in `life-bicycle` was set again at its true size (about 158 px in the 2016 px master: the paint can and the
  large wrench at the same depth give 1.7 to 1.8 px/mm); in `life-bread`, `life-train`, `life-bicycle` and `life-rain`
  the display shows the finished page of the caption (English, drawn by `screens.js`) instead of the recording timer.
  The scripts of that work are not part of the site (one-off retouching).
- **Colour stills**, 3:2, 2400 x 1600: `colour-cream`, `colour-two-tone`, `colour-lilac-grey`, `colour-smoke`, rendered from the design
  data (`launch/studio/blender/colour_stills.py`). Their colours are final; `STILLS` are encoded without chroma subsampling and at
  a higher quality. They are the panels of "Four colors." and the picture beside the form. The grounds under them (`--floor` of a
  panel, the gradient of `.list`) repeat the outermost rows and columns of the stills: measure them again when a still changes.
- **Posters** of the card: `poster-hero`, `poster-gesture`, `poster-asks`, `poster-kindred`, `poster-privacy`, `poster-inside`, made by
  `node tools/posters.mjs [name ...]` with the live scene's own `Studio` (headless Chrome, drawn at twice the size and reduced).
  Transparent, with the card's shadow as black with alpha, so they lie on the ground of the band; the JPEG fallback is
  flattened on its colour. The 4:3 frame is 1600 x 1200; the picture is larger where card or shadow leave the frame. So the
  poster under an area and the first frame of the live card are the same picture, and the change is not seen
  (`test/check.mjs` compares them). In an area that is not 4:3 the frame stands in the middle, not the picture
  (`object-position` of `.slot__poster--wide`), as the live card does. Run the tool again after changing a pose in `stage.js`, the models, the light or the materials.
  `OUT=<dir>` writes them somewhere else, `CHROME=<path>` names the browser; all six take four to five minutes without a GPU.
  After a new pose also run `tools/optimise.mjs pack` and `board`: they leave out what no pose shows.
  The poster of the opening is the largest element of the first view (LCP).
- **Sidecar** `poster-<name>.json` (written by the tool): `{"frame": [x0, y0, x1, y1], "display": [[u, v], [u, v], [u, v], [u, v]],
  "window": [x0, y0, x1, y1, r, c]}`. `frame`: the 4:3 frame in the picture (0..1), when the picture is larger; the build then
  encodes the picture as many times wider and writes `sizes` to match, so that the card in it stays as sharp. `display`: the four
  corners of the display (0..1, clockwise from top left; two quads for Kindred). `window`: the window of the cover glass in
  the display picture (r: corner radius, c: the cut of the upper left corner, shares of its height). With scripts but without the
  live card, the real display is mapped onto the poster there with a projective transform, drawn only inside the window, with
  a soft edge, its white at 241 of 255 like that of the live display (`.slot__display`). The poster of the opening shows the
  lock page without its clock: the clock is drawn over it with the reader's time, so no baked time jumps.
- **Share picture** `og-<lang>` (1200 x 630, JPEG): made by the build from the poster of the opening on the sweep, with the
  start page on its display (the poster itself has no clock), the headline of the language, the name, and the notice that the
  pictures are renderings.

## The film

"Small things count.", 48 seconds, in three languages, opens the section of the same name as soon as its files lie in
`src/assets/film/` (or in `FILM_DIR`):

| File | |
|---|---|
| `small-things-<lang>-16x9.mp4`, `small-things-<lang>-9x16.mp4` | the film, 1280 x 720 and 720 x 1280 (below 600 px of width) |
| `small-things-<lang>.vtt` | captions in the language of the page: the spoken words and the sounds that matter |
| `cover-16x9.jpg`, `cover-9x16.jpg` | the cover; without them the picture of the first scene stands in |
| `small-things-<lang>-<ratio>.av1.mp4` | the same in AV1, half as large, offered first; not needed |

Covers and captions are in the repository. The video files (about 50 MB) are attached to the release
[`launch-2026-12`](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12) as `small-things-web.zip`; unpack them here.

The host of the page has a narrow line, so the player of a release build asks the mirrors in `config.json` -> `film.mirrors` first and our own
host when a mirror does not answer (`ownFirst`: languages for which it is the other way round). `node build.mjs --redirect` writes the films
in the same places for the mirror; publish it before the page, and name the mirrors in the privacy notice.

A language whose files are not complete gets no player: the section opens with the picture of its first scene, and the build
warns. The player is the browser's own (`controls`, `playsinline`, `preload="none"`); nothing plays by itself, and before the
reader presses the grey key only the cover is fetched. The film carries the spoken words in its picture, so the captions, which
name the sounds too, are off until the reader switches them on; they stand at the upper left, under the film's own label. The
grey key stands on the cover, on the free part of the table, the label of generated pictures at the upper right; both go with
the cover when the film plays. The player is never higher than the window: in a low one the film stands whole between two
strips of the night ground. The video counts for no budget; its cover does.

## Licence notices

`dist/licenses.txt` names the software and the fonts that go out with the page and carries their licence texts, read from
`node_modules/<package>/LICENSE` and `src/assets/fonts/`. The privacy page links to it. Add a line in `build.mjs` when a part is added.

## Form

`POST` to `config.json` -> `form.endpoint` with `email`, `colour` (the radios of the colours section belong to the form
through `form="signup"`; none is chosen at the start, and no colour is sent unless the reader picks one), `consent=yes`, `consent_version`, `language`, `source`, `elapsed` and the honeypot
`form.honeypot` (`website`). With scripts the form sends `Accept: application/json` and reads `{ ok, state, field }`;
without, the service answers `303` to `<site>/<lang>/list/<state>/`, which the build makes from `mail-<lang>.json`
`pages`.

**While `form.endpoint` is empty the list is kept by hand.** The page then shows no fields: the key is a link to a ready-made
mail to `company.email` with the request, the chosen colour (added by `form.js`) and the words of the consent
(`form.byMail.*`, `form.consent`), and the address stands beside it for readers without a mail program. The privacy notice
says how such mails are treated (`byMail` in the section on the list), and who delivers the page and runs the mailbox (`insteadByMail`). Whoever reads the mailbox keeps those promises: use the
mails for the list only, take a sender off when asked, and delete the first mail once the address has been confirmed through
the service. As soon as an endpoint is set, the form comes back by itself. Without an address, too (a copy of the page made
by somebody else), the key is disabled in the plain HTML and the form says from the start that the list is not open (first
sentence of `form.states.closed`); with scripts the fields are checked, and the second sentence follows: nothing was sent or saved.

With an endpoint: the service takes a form that arrives within 800 ms for a machine's and answers `400` with
`field: "retry"`; so the page sends at the earliest one second after it was shown, and sends once more when it is asked to.
A request that takes more than 15 s counts as a network problem; after a successful sign-up the key is disabled (one
address, one mail).

## Budgets (config.json)

| | limit | measured 2026-12-25, English page with the film |
|---|---|---|
| HTML with inline CSS and boot, Inter, the poster of the opening (AVIF, its 4:3 frame at 1600 px) | 260 KB | 100.2 KB |
| everything on first view: also `main.js`, the scene's scripts, `case.glb` and `print.png`, the pixel face, and the two pictures that a large screen asks for in advance (the poster of the gesture, its frame at 1280 px, the first picture of "Small things" at 1920 px) | 900 KB | 734.1 KB |
| the whole page (one AVIF of about 1280 px per picture and poster, all scripts and models) | 6 MB | 1459.8 KB |

The models are counted raw: `case.glb` 268 KB, `board.glb` 386 KB. `board.glb` is not part of the first view: it is
fetched when the reader comes within three screens of the privacy section.

The build prints the figures; `test/check.mjs` reports CLS and the LCP element per width (unthrottled, on this host).
LCP on a slow line (1.6 Mbit/s, 150 ms, text as gzip; 2026-12-25, on a loaded host without GPU, three tries each): 0.9 to 1.2 s
at 390 px with two pixels to each of its own, 1.3 to 1.5 s at 1280 px; the element is the poster of the opening. On a real phone it is
still to be measured.
