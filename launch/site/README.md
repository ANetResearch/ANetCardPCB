# ANet Card landing page

Static page in English, French, Spanish and Chinese, built by `build.mjs` (Node 22, no framework). The page is complete without
WebGL and without JavaScript: text, pictures, posters and the form are plain HTML; scripts add the keys, the display, the live card
and the games. It is a page of its own for each language, at `/<lang>/`.

## Build

```
npm install --ignore-scripts && npm rebuild esbuild    # pinned versions, see package.json
node build.mjs                                        # every language that has its texts -> dist/
node build.mjs --lang=en --fast                       # one language, fewer image widths (development)
BASE=/ANetCardPCB/card/ node build.mjs --draft        # another base path, without the release checks (tests)
node build.mjs --release                              # release build at "/" (refuses placeholders, see below)
node build.mjs --redirect                             # the pages for the former address, and the mirror's copies -> dist-redirect/
node build.mjs --serve=8080                           # build, then serve dist/ on 127.0.0.1 under BASE
MAPS=1 node build.mjs                                 # source maps beside the scripts (development)
node test/check.mjs [--lang=en] [--quick] [--live]    # the checks of the built page in a browser (see "Checks")
node tools/posters.mjs [hero kindred ...]             # posters from the live scene's own Studio -> src/assets/img/
node tools/icons.mjs                                  # favicon.ico and apple-touch-icon.png, drawn for their pixels
python3 tools/typeset-zh.py [--check]                  # hard spaces and rules of setting in the Chinese copy
FILM_DIR=<dir> node build.mjs                         # the web files of the film from another folder (default src/assets/film)
POSTER_DIR=<dir> node build.mjs                       # posters from another folder first (development)
```

The first full build encodes every picture in AVIF and WebP (several minutes, 8 threads); the results are cached in `.cache/img/`, and
later builds take 15 to 30 seconds. `--fast` uses two widths and quick encoders. Two builds of the same files give the same bytes.

Output: `dist/<lang>/index.html`, `dist/<lang>/privacy/`, `dist/<lang>/list/<state>/` (answers of the list service
for plain forms), `dist/index.html` (default language), `dist/404.html`, `dist/sitemap.xml`, `dist/robots.txt`, `dist/licenses.txt`,
`dist/favicon.ico` and `dist/apple-touch-icon.png` (fixed names), `dist/assets/` (hashed names, to be cached for a year). CSS and the boot
script are inlined into each page; fonts, scripts, pictures and models are files. Every URL carries `BASE`, so the same build works at any
path; absolute URLs (canonical, `hreflang`, Open Graph, sitemap) use `config.json` -> `site.origin` + `BASE`.

The build fails on:

- a missing text key, or a key that is missing in one language and present in another;
- an unknown key: a text in the copy that has no place on any page;
- a text longer than its place (the number after each key in `src/template/*.mjs` is the room the layout gives it), or more visible
  words than `config.json` -> `budgets.words` allows (`node build.mjs --words` prints them);
- a placeholder it cannot fill, a link to an unknown target, a character that the fonts of the page do not have, `undefined` or `NaN`
  in a finished page;
- pages of languages that change into each other in place (`inPlace` in `src/languages.mjs`) and are not the same tree of elements;
- a budget overrun (`config.json` -> `budgets`, counted as transferred bytes: gzip for text, raw for pictures and fonts);
- in a release build, a consent text (`form.consent`) that changed while `config.json` -> `form.consentVersion` stayed
  the same (`consent-lock.json` keeps the SHA-256 of every released version's texts; preview builds warn). Every
  build writes `dist/consent/<version>.json` with the texts and their hashes, for the list service to store with each
  address;
- in a release build (`--release`, or any `BASE` other than `/`): a company name, address or email in `config.json`
  that is still a `[placeholder]`; without a `form.endpoint` the list is kept by mail (see "Form"), which needs a real email.
  Preview builds show neutral stand-ins for name and email in the page's language. An address that is still a placeholder is shown
  nowhere: its line in the foot is left out, and on the privacy page the comma before it goes too.

Warnings (not failures): placeholder pictures or posters in use; the film's files not there; French texts with a plain
space where French typography wants a no-break space.

## Files

| Path | What |
|---|---|
| `server/` | the waiting list, and `server/deploy/`: scripts that put page and list on one Linux host (`server/README.md`, section 3.1) |
| `config.json` | site origin; company name, address (one string for all languages), email; form endpoint and consent version; film; links; budgets |
| `build.mjs` | the build |
| `src/languages.mjs` | what differs between the languages and is not a text: name, code, fonts, whether the page changes into it in place |
| `src/words-check.mjs` | read by the build: the languages are one tree, no sign is a character of a font |
| `src/template/page.mjs` | the landing page, one function per section |
| `src/template/pictures.mjs` | `picture()`: `<picture>` with its room, its tone and its widths |
| `src/template/shell.mjs`, `small.mjs`, `parts.mjs` | head, bar, foot; privacy, list answers, 404; keys, form, signs, slot tag, question |
| `src/styles/*.css` | in the order of `index.css`: `tokens`, `motion` (all times, ways and curves), `base`, `type`, `keys`, `notebook` (paper), `bar`, `slot`, `play` (the areas of the live card), `layout`, `signup`, `hero`, `sections`, `controls`; `moved.css` for the redirect pages; a language may have a sheet of its own |
| `src/styles/zh.css` | the faces and measures of the Chinese page, set after `index.css` on that page only |
| `src/js/boot.js` | inlined into `<head>`: marks scripts and reduced motion |
| `src/js/main.js` | puts the parts together; the first screen, the words of the gesture, the request's keys, the choice of a look, the start of the live card |
| `src/js/areas.js`, `idle.js`, `loader.js`, `enter.js` | when anything happens at all (see "Loading" and "Movement") |
| `src/js/ui/` | bar, languages (`languages.js`; `words.js` and `tree.js` change the words), signs, questions, films (`film.js` with sound, in a room of their own; `reel.js` the silent ones that move by themselves), the booklet (`book.js`), the looks (`looks.js`), thanks; `time.js` reads the numbers of `motion.css` |
| `src/js/os/` | the software of the card in the first screen, and its games |
| `src/js/os/strings.js`, `strings-zh.js` | the words of the card's software, English and Chinese |
| `src/js/scene/` | what the display shows in each section, the display over the posters, the scenes, the live card |
| `src/js/deck/` | the live card in the hands, for phones and tablets (see "On a phone") |
| `src/js/screen.js` | the display: wraps `launch/studio/ui/screens.js` (copied at build time) |
| `src/js/sound.js`, `sound-map.js`, `src/assets/sound/` | see "Sounds" |
| `src/js/ears/` | the voice function, fetched with the first press on A |
| `src/js/form.js` | the waiting list: small and first, so that the field works while the rest is on its way |
| `src/assets/fonts/` | the faces, cut down to their characters by `subset.py`; licence texts beside them |
| `src/copy/` | texts: `<lang>.json`, `meta-<lang>.json`, `privacy-<lang>.json`, `mail-<lang>.json` (`pages` only is used here); `KEYS.md`: where each key stands and how long it may be |
| `src/assets/img/` | posters; `img/life/`: the photographs and `photos.json`; `img/booklet/`: the pages of the booklet; the four colour stills, from which the grounds and the light of the page are measured; `src/assets/film/`: the web files of the films, when they are there; `src/assets/icons/` |
| `src/assets/models/` | the live card |
| `tools/` | models, light, posters, icons |
| `test/check.mjs` | the checks in a browser |

## Copy

Links in texts are `[text](key)`; keys: `links.board`, `links.case`, `links.firmware` (from `config.json`), `links.privacy`, `links.home`,
`links.form` (made per language), `company.email` (a `mailto:` link, plain text while the email is a placeholder). Emphasis is `*text*`.
`{company_name}`, `{company_address}`, `{company_email}` are filled from `config.json`; `{email}`, `{title}` and the other runtime
placeholders of `a11y.live.*` and `form.states.*` are filled by the scripts. Links to GitHub get the visually hidden `a11y.external`,
unless their sentence names GitHub already. The card's display speaks the language that `languages.mjs` names for the page
(`display`: English for French and Spanish readers, Chinese on the Chinese page); the scripts get its strings from that copy
(`data.display`), and the texts beside the card stay in the reader's language. The whole list of keys, with their places and their
room, is `src/copy/KEYS.md`.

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
  where the wall meets the floor behind the card, floor, paper again at the foot (`--sweep-end` names another ground to end in, as the
  request does, which runs on into the lilac of Kindred). `.sweep` is the same studio without a band: the gesture stands in it. The other
  changes of ground (the dark of the keys, lilac, night, smoke, the table of the booklet, paper) are clean edges on purpose. The ground of the looks is that of their film, row by row. Berry `#87304A` is the only accent (links, focus, the
  light of a choice); on night and smoke, links and focus are paper or ink because berry does not reach 3:1 there.
- **Type**: Inter only, optical size automatic (Inter Display at headline sizes). Headlines 760-780, tracking -0.036 to
  -0.042 em, growing with the window (`--fs-h1` 52, 88 and 128 px at 390, 1280 and 1920; `--fs-h2` 41, 60, 88; `--fs-word` 52,
  78, 114); text 430 at 17-21 px; nothing under 16 px except the pixel slot tags (Fusion Pixel at exactly 12 px).
  Until Inter is there, the system's face stands in it with the same width of a line in three weights (`Inter Fallback`, `base.css`),
  so that nothing moves when the letters change. `parts.headline()` moves a headline by the side bearing of its first letter (`hang()`),
  so that it stands optically on the edge of the text below. Figures are tabular; the subset keeps tabular forms for
  the ten figures only, so spaces and punctuation stay proportional.
- **Grid** (`layout.css`): `.grid`, twelve columns with named lines between margins of five percent, up to a page of 1920 px;
  `full-start` and `full-end` are the edges of the window. Column n lies between the lines n + 1 and n + 2. Text begins on the
  lines of columns 1, 6, 7 and 8 and of the thirds.
- **The A key** (`parts.key`): a matte berry cap 2 px proud in a groove of the ground, the label beside it; the cap goes
  down 2 px on `:active`, on `.is-down` (pointer and touch, set by main.js) and while Space or Enter is held. B is the same key with
  `letter: 'B'`; START, the start of the film and the sound switch are grey; the cross key answers left and right. All keys are lit like
  the card, from the upper right.
- **The first screen** says once, and without a manual, that one can play with the card: a small grey key "Play" stands under its left
  half, the twin of START on the case, and "Hold A and talk" under its right half, the twin of A. Both go down with their twins, whoever
  presses those.
- **Paper** (`notebook.css`): the page that the gesture leaves, Lea's note, the slip with the visitor's own words. Every line of text sits
  on a rule. Their shadows are `box-shadow` on a box behind the sheet, never a filter on what scrolls.
- **"Small things count."** is a wall of photographs in rows that end flush: in a row every picture is as wide as its share of the row
  (`--ar`), so all are equally high, at every width and without a script. The film's cover is a picture of the last row. Below 600 px the
  wall is a strip to be drawn aside, each picture 4:5 around its people, the next one always looking in, and the film stands under it.
  Under a picture stand the slot, the hour and one line of the diary; nothing else is written there.
- **Pictures that move by themselves** (`reel()` in `page.mjs`, `reel.js`): A and B in the dark, and the looks. They are the ground of their
  section, without sound and from our own host; their first picture stands there from the start and stays where the reader saves data or asked for
  less motion. They run while a third of them is in view, and a small key stops them.
- **The booklet** (`.book`, `book.js`): eight pages, in wide windows a stapled booklet that opens to double pages, on phones single pages. What lies
  is the pages themselves (`data-at`); the leaf that turns is drawn into a canvas over them, as 108 narrow strips of a sheet that bends, under the lamp at
  the upper right. It can be drawn over by hand, pressed, or turned with the keyboard. Without scripts the pages are a strip.
- **The looks** (`.chip`, `looks.js`): the label of a radio button is a small card. While the film runs, the lamp under the look that is seen is lit; a
  press turns the card to that look: it leaves as it is, and when it is edge on, the film goes to the same moment of the other look.
- **While somebody talks** (`is-hushed` on the root) the room goes quiet: `--hush` lies over the opening and the bar, the light of the room
  on the card steps back with it, and the lights and the display are what shines.

## Loading

The first screen is complete, and can be used, before anything else has come: words, field, key and the picture of the card are less than
94 KB on the line. It comes whole: until its end has arrived, two seconds at most, nothing of it is seen (`hero.css`), so nothing in it moves
when a line stops and goes on. Then, in this order:

| | what | how |
|---|---|---|
| 1 | HTML with its CSS and `boot.js`, Inter, the poster of the opening | `preload`, `fetchpriority=high` |
| 2 | `form.js`, `main.js`, the poster of the gesture | `fetchpriority=low`; the display comes on over the poster |
| 3 | the engine, `case.glb`, `print.png`, side by side | asked for after the first paint (`data-engine` on the script of main.js names them), read when the browser is idle |
| 4 | all other pictures, the nearest first, one after the other | when the card lives; without it 4 s after `load` |
| 5 | the sounds, the board, the shelf of games | when nothing else is to be done |

- **Pictures** (`src/js/loader.js`, `src/template/pictures.mjs`). Every picture has its room before it comes (`width`, `height`, the
  layout). In the document all but the first are `loading="lazy"`, so the page is complete without a script. With it, a picture is fetched
  and unpacked as soon as its place is less than one and a half windows away. One that is not there when its place comes into view (a slow
  line, a hasty reader) shows its tone, three colours of its own, and comes in over it in 250 ms; one that is in time is simply there. A
  picture that fails leaves its words in its place and is asked for again when the line is back.
- **Work** (`src/js/idle.js`). Whatever nobody waits for goes through `idle(f)`: one piece after the other, never while the page moves,
  never within 200 ms after a hand has touched anything, never in a tab that is not seen.
- **Saving data** (`navigator.connection.saveData`): no engine before the reader reaches for the card, no pictures ahead of him, no sounds.
- **Speech files, games and the film** are fetched when somebody asks for them.

## Movement

**The rule of rest.** `src/js/areas.js` is the only listener of the scroll. While the page moves nothing is measured, drawn, compiled or
decoded, and the live card stands still in its place in the page; 150 ms after the last event of the scroll `areas` reads the places
once, and everything begins from there. Nothing on the page is pinned, and no effect follows the wheel, except the open view, which the
browser itself moves (`animation-timeline: view()`, nothing where that is not known).

- **Entrances** (`src/js/enter.js`): headlines and the few words under them come up by 20 px in 500 ms, 80 ms apart, once, when their
  section is 4 % in view. What is already further in when it is noticed stands at once: nobody waits for words. Pictures do not enter.
- **Scenes**: the gesture, the request and Kindred play once each when their section has come to rest, on the live card or on the display over
  the poster; the word of the present step has full ink, and a press on a word plays from there.
- **Numbers** stand in `motion.css` only. Keys: 60 ms down, 150 ms up. **Reduced motion**: every end state at once, nothing by itself;
  the card answers its keys.

The parts speak over one bus: `emit(type, detail)`, `on(type, f)` in main.js; every event is also sent to the window as `anet:<type>`.

| event | from | detail |
|---|---|---|
| `move`, `rest` | `areas.js` | `rest`: `{ pose, slot, share }`, the area of the live card that shows most (60 % at least), or null |
| `left` | `scene/run.js` | `{ pose, slot }`, between `move` and `rest`: this area has given the display away |
| `step` | the card model | `{ pose, step, on }`: a scene has come to its next step; `on: false` at its end |
| `replay` | the words of the gesture | `{ pose, from }`: play the scene again, from this step on |
| `play` | the software of the card | `{ on, id, halted }`: somebody plays (`shelf` or a game), or has finished; `halted`: paused |
| `lang` | `ui/languages.js` | `{ lang, data }`: the page has changed its language in place; nobody keeps a piece of `data` |
| `colour` | main.js | `{ colour }` |
| `key`, `roller`, `switch`, `lights`, `float`, `os` | the software of the card | what moves on the card, and which page its display shows |
| `entry`, `entry-clear`, `talk`, `ears` | the same, and main.js | the visitor's own words, the voice function |
| `joined` | main.js | somebody has joined the list |

## Interface

`src/js/ui/index.js` puts the parts together: `initUi({ data, on, emit, say, sound })`, called once by main.js. Without a script the list of
languages, the questions and the form work as the browser does them.

**Times, ways and curves** stand in `src/styles/motion.css` and nowhere else. The scale is that of [transitions.dev](https://transitions.dev):
names, values and the notes on their use are taken from there, only what the page needs; a rule that follows one of its transitions names it in
the comment beside it, and that comment stays with the rule. Under it stand our own numbers, each with its reason: rubber keys, the five lamps,
paper, the memory card, the shortest wait that is shown. Scripts read the same names (`js/ui/time.js`), and with reduced motion all of them are zero, so every
change is there at once. Only `transform`, `translate`, `scale`, `opacity` and lines are moved, and nothing is blurred; two small things
change their size, an answer that unfolds and a key whose words have changed.
A change can be turned round at any moment: a question that is closed while it opens goes back from where it is.

**Signs** are one family: lines on a grid of 24 with a pen of 2 and round ends (`js/ui/signs-data.js`, outlines of Lucide, each as one path).
The templates write them with `sign('down')`. A sign with two states changes its shape: `setSign(svg, name)` in `js/ui/signs.js`, by
[morphicons](https://www.morphicons.com), which is loaded when the page has nothing else to do; before that, and with reduced motion, the other
sign simply stands there. No character of a font and no emoji stands for a sign: the build looks for them in pages, styles, scripts, copies and mails
(`fontSigns` in `src/words-check.mjs`) and stops.

**Another language, on the spot.** The links to the other languages are links. For languages with `inPlace` (`src/languages.mjs`) they carry
`data-to-lang`, and `js/ui/words.js`, which is loaded when somebody comes near one of them, does this:

1. The page that the link leads to is fetched; the one that is left is kept at hand for Back.
2. Both pages are walked side by side (`js/ui/tree.js`); the result is a list of changes, complete before the first of them is made.
3. The words in the window leave, all changes are made in one task, the new words come. In the same task `#anet-data` and the address change, the
   event `lang` is sent, and what the reader looks at keeps its place. Then the live region says it. The card is not touched.

Whatever is not as it should be before step 3 (the script or the page late by more than 5 s, the page in half, of another edition, with another element) leads to the
link itself: the browser opens the page. Without a line the page stays, and it is said. Back, Forward, bookmarks and shared addresses are those of ordinary pages.
The language somebody has chosen is kept (`localStorage`, key `language`); a visit at the address without a language begins in it (`src/js/boot.js`).

What follows for templates and scripts:

- The pages of these languages are **one tree**: the same elements in the same order. Texts may differ, words inside a line (`span strong em b a br`)
  too, and the attributes listed in `TAKE` of `tree.js`. The build walks the finished pages with the same rules and stops otherwise.
- **`data-own`** marks what a script makes or writes. Alone, the element is stepped over with all that is in it; with names (`data-own="class aria-pressed"`)
  only these attributes are.
- Whoever puts words into the page writes them again at the event `lang`. Nobody keeps a piece of `data`: the object stays, its content changes.
- A block of text that should breathe with the others is named in `BLOCK`, a thing that glides when lines come or go in `THINGS` (both in `words.js`).
- A language of its own kind (other pictures, other lists: Chinese) has no `inPlace`; its links are ordinary ones.

## The Chinese page

`/zh/` is a page of its own kind: the same sections, scripts and card, but other photographs, the film of the Chinese campaign, its own faces and a card
that speaks Chinese. `src/languages.mjs` says all that is different and is not a text; a language added there, with its four files of copy, gets its page,
its place in the lists of languages, the map of the site and the redirect of the web server.

**Copy.** `src/copy/zh.json`, `meta-zh.json`, `privacy-zh.json`, `mail-zh.json`. It is written, not translated: short sentences, no exclamation marks, the
reader is not addressed. `python3 tools/typeset-zh.py` after every change sets the hard spaces ("14 天", "按住 A") and names what is against the rules of
Chinese setting; `--check` only reports. U+200B marks a place where a line may end: headlines and short texts break after a mark or there, never inside a phrase
(`word-break: keep-all`). `node test/lines-zh.mjs` looks at the end of every line in 21 widths, from 320 to 2560 px: no line begins with a mark, no phrase is broken, no
character stands alone in the last line. When it finds something, U+200B goes into the copy where the phrase may be parted, or a shorter word does.

**Faces.** Headlines are Noto Sans SC at 900 ("Han Head"), cut down to the characters of the headlines; running text is the face of the reader's system
(PingFang, HarmonyOS Sans, MiSans, Noto, YaHei); Latin letters and figures stay Inter, but the marks that both scripts share (quotation marks, dashes, dots)
come from the Chinese face. The display has a cut of its own ("Han Display") and the Chinese characters of Fusion Pixel. After a change of a headline, of the
words of the display or of the games' names cut them anew; the build stops when a headline has a character that is not in the face:

```sh
npm pack @fontsource-variable/noto-sans-sc@5.3.2        # unpack it into a folder; Fusion Pixel 12: release 2026.11.10 of github.com/TakWolf/fusion-pixel-font
python3 src/assets/fonts/subset-zh.py <folder of noto-sans-sc> fusion-pixel-12px-proportional-zh_hans.ttf        # needs fonttools and brotli; the same input gives the same bytes
```

`src/styles/zh.css` holds every measure that was made for Latin letters: smaller large type, wider lines, no tracking, rules of the notebook under deeper
characters. Marks in headlines are half as wide as a character, as in good print, and characters with much air at their sides (日, 自, 己) are cut closer.

**The card** speaks the language of the page's `display`: `js/os/strings.js` has the English words and how a language is written (`TONGUE`: what stands
between two lines, how fast it is typed, where a line may be cut), `js/os/strings-zh.js` the Chinese ones, loaded on this page only. `js/screen.js` breaks
Chinese lines by the same rules as the page. Two posters show words (`poster-gesture-zh`, `poster-asks-zh`, `tools/posters.mjs --lang=zh`).

**What a machine has made** carries "AI 生成" in the picture on this page (`zh.css`: `.snap__pic::after` for the photographs, `.film__open::before` for the cover of the
film): the rules of mainland China (GB 45438-2025) want characters of at least a twentieth of the shorter side. The film has it at its beginning, the foot says it in a
sentence, and every file carries the record.

**The film** is that of the campaign, "存档" (60 seconds, subtitles in the picture): `config.json` -> `film.names`, `film.subtitled`, files `save-60-zh-*` in
`src/assets/film/`, made from the masters in two passes (H.264, 1 Mbit/s) and with SVT-AV1 (0.6 Mbit/s); its record of generated content stays in the files. Our own host
is asked first, because the mirror is slow in China (`film.ownFirst`).

**The bare address.** `/` answers in English, or leads to the page in the first language of the browser (`server/deploy/setup.sh` takes the languages from the
folders of the page). The redirect ends in an empty query, `/zh/?`: by that the page knows that nobody asked for this language, and a language the reader
once chose in the list goes before it (`js/boot.js`, `js/ui/languages.js`; kept in `localStorage`, no cookie). An address with a language is never changed.

## Stage areas and the scene

One canvas for the whole page, `#stage`. The live card is in the **stage area** that shows most; the other areas show their posters,
which are pictures of the same scene, so the change is not seen:

```html
<figure class="slot slot--hero" data-stage="hero" data-bleed id="stage-hero"><div class="slot__frame"> … poster <picture> … </div></figure>
```

| area | section | the live card comes | what happens there |
|---|---|---|---|
| `hero` | the first screen | yes | the software of the card: clock, diary, friends, colours, games; A held and let go writes the visitor's own words |
| `gesture` | hold, talk, let go | yes | the three steps, once; the words beside the card light with them |
| `asks` | the request | yes | cross key and A or B answer it, on the card, under it and on the keyboard |
| `kindred` | two cards meet | yes | they touch, the lights run over, two halves of a face become one |
| `privacy` | night | no, a picture | the microSD card comes half out of its slot, once (`[data-sd]`, when the poster is there in two layers) |
| `inside` | the open card | no, a picture | three layers come together as the reader scrolls (`[data-layer]`), the names of the parts beside them |

The chosen look (`input[name=colour]`, nine values: `LOOKS` in `page.mjs`) changes the live card (its plastic, its keys and its print:
`COLOURWAYS` in `scene/materials.js`), the page "Color" of its software and the film of the looks, and goes with both forms. The print of a look is a
picture of the whole face in three inks (`src/assets/models/look-<look>.webp`, 5 to 64 KB), fetched when the look is chosen; `node tools/prints.mjs` makes
them from the artwork that goes to the UV printer (`enclosure/E4/web`), and draws the grooves of Lilac gray in the light of the lamp of the page.

Geometry, set by CSS: an area is the rectangle in which the 4:3 frame of the pose is fitted. Its width is `--w` of the section
(`sections.css`, `hero.css`), chosen so that the card, not the frame, has its place on the grid; the frame may stand partly outside the
window. With `data-bleed` the drawing is not cut at the area: card and shadow run on to the edges of the band. In windows that are wide
and low (a phone held sideways, a laptop at 200 per cent) words and card stand side by side.

When the live card has an area, `data-live` stands on it and its poster gives way; without it the poster is there in the same frame (lost
context, error, the card gone to another area). On a machine that draws slowly the card lives in the first screen only.

**The exchange.** It happens when the page has come to rest (`areas.js`, event `rest`), in one task and so in one frame:

1. `run.js` settles the scene of the area before, leaves its last display on its poster (`flat.keep`), sends `left`, and gives the display to the
   new area: the software of the card draws in the first screen (`os.enter`), a scene stands as it begins (or, once seen, as it ends).
2. `stage.js` draws the new area exactly as its poster has it, moves the canvas there, sets `data-live`, and takes it from the area before. When
   that one is still in view, the card first goes back to the pose of its poster (0.32 s). From this first picture the card goes over into
   what the scene has come to (0.4 s).
3. An area that is not ready, because its programs or the second card are not there yet, keeps its poster and gets the card at a later rest.

While the page moves nothing is drawn, measured or compiled, and the clocks of the scenes and of the software stand (`card.hold`, `os.hold`); the canvas
hangs in its area and scrolls with it like any picture. The card in another colour than the posters leaves a picture of itself in the
place of each poster (`.slot__kept`).

Why the exchange is not seen, and what has to stay so: poster and live card come from the same `Studio`; the display over a poster is drawn
inside the window of the cover glass as the camera of that pose sees it (`window` in the sidecar); the canvas stands on whole pixels of the
screen, and the card is drawn where the browser really lays the poster, which is up to half a pixel beside its place (`measure`); the size of
the drawing is rounded as three.js rounds its viewport (`layout`).

**Entry point**: `src/js/scene/index.js` exports `async function start(api)`. main.js imports it after the first paint (double rAF, then
idle) when WebGL2 exists. `api`:

| Member | |
|---|---|
| `areas`, `idle`, `loader` | see "Movement" and "Loading"; `loader.near(el, margin, f)`: once, when an element comes near |
| `slots()` | the areas of the live card (`[data-stage]`) |
| `display`, `display2()` | the display (`canvas`, 2x of 320 x 172, sRGB, `version`), and that of the second card, or null |
| `model` | what the display shows, what each key does, and the clock of the scenes (`src/js/scene/display.js`) |
| `flat` | the display over the posters (`src/js/scene/flat.js`) |
| `press(key, down)`, `roll(steps)`, `power(on)`, `touched(x, y)` | a hand on the 3D card: the same way as the keys of the page |
| `leds()`, `lights()`, `floating()`, `state()`, `limit(n)` | the lamps, whether the card floats, what the software is doing, how often it may draw (0: a slow machine) |
| `colour()`, `still`, `on(type, fn)`, `say(text)`, `base` | chosen colour, reduced motion, events, the live region, the base path |
| `live(stage)` | after the first picture is ready: `#stage` gets its name, and the pictures further down are fetched |
| `fail()` | on a fatal error or a lost context: the posters come back; the card comes back by itself up to twice (`index.js`) |

Assets imported by the scene go through esbuild's file loader and get hashed names:
`import caseUrl from '../../assets/models/case.glb'` gives a URL string. The board's URL is in a chunk of its own
(`board-url.js`), so `board.glb` is fetched only for Smoke and for Kindred. three.js is in `package.json` (0.188.0). The scene must not import a module
that main.js has too, or both would share a chunk, one more request: what it needs from there (times of the scenes, the display) comes through `api`.
`?debug` in the address exposes the stage as `window.__anetStage`; `?poster` keeps the still pictures.

### The scene files

In main.js, without three.js:

| File (`src/js/scene/`) | |
|---|---|
| `display.js` | the card model: which page the display shows in each area, the clock of the scenes (`begin`, `play`, `end`, `hold`, `t`), their times (`GESTURE`, `KINDRED`), what the keys do in the request, lamps, words for the ear. A scene plays without WebGL too, on the display over the poster |
| `run.js` | what happens at a rest, in its order (above); each scene plays once in a visit and comes back when somebody points at the card or taps it (`.slot__over`), or presses a word of the gesture (event `replay`) |
| `flat.js` | the display over the posters: a canvas for each display, laid into the picture by a projective transform |
| `play.js` | the play mode of large windows (phones: `src/js/deck`; event `play { on, id, halted }` of the card's software): where the display has to be in the window (`display()`: as large as fits, and so that each of the 160 x 86 pixels of a game gets a whole number of pixels of the screen, where that changes the size by less than 8 %), the pointer on the display, the keyboard, "Leave" and pause, what steps back and cannot be reached meanwhile. Pressed further down on the page, "Play" first takes the page to the top. Styles: `play.css` |

In the chunk of the live card:

| File (`src/js/scene/`) | |
|---|---|
| `index.js`, `board-url.js` | the entry point; the board's address |
| `stage.js` | the live card on the page: the exchange, the loop, sizes and pixels, keys and lights with springs, the first screen, how near it comes while somebody plays, what is prepared when, the end |
| `scenes.js` | how the cards move in the gesture and in Kindred: functions of the scene's time, without memory, so a scene ends exactly where it began |
| `studio.js` | `Studio`: renderer, light, card, shadow, camera, and the poses (`POSES`). The poster tool uses it alone, so it knows nothing of the page |
| `body.js`, `touch.js` | the first screen: how the card floats, leans and turns; what a hand does with it |
| `card.js`, `materials.js` | the card, its moving parts and its materials. `case.glb` holds what is seen of the closed card, with a dark block in place of its inside; `board.glb` what the open view and Smoke show besides. The second card is made from the first one's model and shares its shapes on the chip |
| `light.js`, `floor.js` | the light of the colour stills: the lamp, the room as a small table, the tone curve; the shadow on the floor |
| `spring.js` | a critically damped spring, exact for any time step |

Rules the stage keeps:

- **One canvas**, as wide as the page (2200 px at most) and as high as the window or the highest area. Nothing is made anew when the card changes its place. It is
  laid in shares of its area, so it stays on its place while a window is drawn larger; 120 ms after the last change it is drawn in the new
  size.
- **Framing**: every pose is set in a 4:3 frame, that of its poster. After a change of `POSES` the posters have to be drawn again.
- **When it draws**: under a hand, in a scene and while somebody plays every frame; while the card plays by itself 30 pictures a second at most; while it only
  floats, a new one when it has moved by a third of a pixel, 10 to 20 a second; otherwise none. Without a graphics chip 8 a second, and
  none for the floating when a picture takes longer than 120 ms.
- **No long tasks**: programs, textures, the board, the second card and the first picture of an area (64 x 48 px, unseen) are made one by
  one when the page rests and has time (`api.idle`). A program counts as ready when its uniforms and attributes have been asked for: that is what takes the
  driver long. Kindred is made ready within two windows of it, or six seconds after the card has come; with it there are 41 programs, 17 of them for the first
  screen (what is seen through the clear shell of Smoke is drawn without the tone curve and needs its own).
- **Pixels**: the ratio of the screen up to 2; a screen with a ratio below 1.5 is drawn with 1.5 pixels to each of its own, except by a software
  renderer. At most 4 million pixels with native MSAA, 5.2 million without. When more than half of 20 moving pictures took longer than 24 ms, a
  fifth of the ratio goes, once, until the window has another size. What is seen through Smoke has 0.7 million pixels at most (`THROUGH`): the buffer for it is
  the largest thing on the chip.
- **Light and material**: the live card stands in the light of the four stills (`launch/studio/blender/colour_stills.py`).
  One lamp with a shadow map, a room of 48 x 24 cells measured in the same scene, the tone curve of the stills as a closed
  formula, base colours and roughness from the script; the shadow on the floor is computed for the same lamp and room. The
  shadow map and the floor are drawn again only when something has moved. Smoke uses transmission at half resolution. The looks
  beside Cream and Smoke have the colours of the film `nine-looks`, not of a still. The numbers in `light.js` come from `tools/studio_light.py` (Blender, headless): `room` measures the lamp and the room, `curve` fits the
  tone curve.

## Games

On the display of the first screen stands a shelf with four cartridges: "Small things", "Run", "Quiet", "Memory palace". START
opens it from everywhere, and so does the key "Play" of the page (`os.press('start', …, 'page')`), also while the card stands at
another section: then `play` is sent at once, the page goes back to its beginning (`scene/play.js`), and with `os.enter()` the shelf
is there, or the game that was left. When nobody touches the card for seven seconds, it plays by itself: another game each time,
and all four before one comes again.

| Path (`src/js/os/`) | What |
|---|---|
| `games/index.js` | the list: id, title, `load()`, in the order of the shelf |
| `games/arcade.js` | everything between the software of the card and a game: choosing, the name, pause, counting, the end, once more, the best of this visit, and the thumb that plays when nobody is there |
| `games/shelf.js`, `cards.js`, `pad.js` | the picture of the shelf; what stands over a game (name, signs for the hands, pause, end); the hands, step by step |
| `games/run/`, `quiet/`, `palace/` | three games |
| `game/` | "Small things", and what all of them share: `pen.js` (a picture of 160 x 86 pixels, each two by two of the display), `smiley.js`, `things.js`, `light.js` (the light of a day), `day.js` (`random(seed)`), `picture.js` |

The code comes in pieces: the shelf with START or with the first demonstration, a game when its cartridge is chosen; for a
visitor the other three follow at once, so that their labels are there. Nothing of it belongs to the first view.

A game is a module:

```js
export const meta = { id: 'run', title: 'Run', pointer: 'tap', hands: 'a', say: { begin: '…', over: '… {n} …' } };
//   pointer: 'tap' a press anywhere is A, 'move' the pointer leads, 'walk' a press on a place
//   hands:   the sign in the corner until the first press: 'a', 'cross' or 'both' (left out: it follows from pointer)
//   say:     sentences for screen readers; the page has them in the reader's language (a11y.os.say.<id>)
export class Game {
  constructor({ seed, best }) {}   // the same seed and the same hands are the same round
  run(dt, input, on) {}            // dt in s; fixed steps of 1/60 s, at most 0.16 s are caught up. input() before each step gives
                                   // { left, right, up, down, a, b, point: { x, y, down, touch } | null }, always the same object;
                                   // on({ type: 'sound', name, n }), on({ type: 'say', name }), on({ type: 'over' })
  auto() {}                        // the player of the demonstration: an object with step() -> the same input
  draw(g, w, h) {}                 // the whole display; nothing is allocated for a picture
  get score() {} get over() {} get lamps() {}      // lamps: six numbers from 0 to 1, the five under the display and the status light
  page(g, s, t, o) {}              // only where the end has a page of its own instead of the score ("Small things")
}
export function cover(g, t) {}     // the label of the cartridge: 72 x 48 pixels, t seconds since it was chosen
```

No clock, no chance and no page in a game: `src/js/os/test/play.test.mjs` holds all four against this, plays them through the
software with keys, with one finger and by themselves. A new game needs its folder, a line in `games/index.js`, a name in
`strings.js` (`T.games.names`), a sign for the back of its cartridge (`SIGN` in `shelf.js`) and the hour of its light (`DAY`
in `arcade.js`). The shelf is full with four: with a fifth the backs have to become slimer (`SLIM`).

**Hands.** On the shelf left, right, the wheel and the pointer choose, A, START or a press begins, B goes back. In a game START
pauses, B goes back to the shelf, where the game waits in its cartridge, SELECT and Escape leave; A never talks there, only the
key of the page does. After the end a press begins again in the same moment (0.4 s after the last hit at the earliest). The first
press in a demonstration takes it over in the same step. Behind another tab, in another section and after 25 seconds without a
hand a game stands still; 45 seconds later the card is a clock again, and the game waits in its cartridge. The signs on the display
follow the hand that was used last (`os.by`: `keys`, `mouse`, `touch`); on a device with a finger they begin with the finger.

**For the page and the scene** the software sends `play` `{ on, id, halted }` when a visitor is at the games (`id`: `shelf` or the
game; `halted`: paused or over), and offers `os.point(kind, x, y, touch)` for a pointer in px of the display, `os.glass(touch)` for
what a press on the display means (`'now'`, `'tap'`, `''`), `os.escape()` and `os.hold(on)`: while the page moves, time and drawing
stand still. `os.arcade.G.meta.pointer` is the kind of pointer of the game at hand: over a display on which the pointer leads, the page hides its
arrow.

Tests without a browser: `node --test src/js/os/test/*.test.mjs`. `stand.mjs` is a card without a page, in a time of its own;
`toys.mjs` four small games that remember what they were given. `anything.test.mjs` lets visitors press, point, scroll, switch, talk
and change the language in any order and holds that the card always comes back to its clock, no key stays down and no page is
stuck: `ROUNDS=600 FROM=1000 node --test src/js/os/test/anything.test.mjs` tries more of them, and a line that fails names its seed.
In the built page: `node test/games.mjs` (a browser without WebGL, a mouse at 1280 px, a minute and a half): the card plays by
itself, a press takes over, the card comes nearer, each game is begun, played, paused, gone on with and left, and "Play" works from the next section.

## On a phone: the card in the hands

In a window narrower than 64em, or not higher than 36em, the small card of the first screen is played where it stands, with its own keys, and keeps its
place and size. "Play" takes it into the hands (`src/js/deck/`): the live card comes up, turns, and lies in the window with air round it (`ROOM`), seen
straight from the front, in its own proportions, on an empty ground. The next section begins below the window, also behind the bars of a phone. Nothing else is drawn, and no key that the card does not have:
two thumbs are on its keys, its switch and its wheel. It is the whole card, not only the games: diary, friends, colours, A held to talk. A small
sign in the corner that the case leaves free leads back, as do Escape and the way back of the phone (an entry in the history of the browser).

| File | What |
|---|---|
| `layout.js` | where the card lies, a function of the size of the window: level in a wide one, turned by a quarter in an upright one. The places of its parts in mm, from the model; `part(x, y)`: what a thumb means there; `arms()`: the arms of the cross under it |
| `feel.js` | the tick of a key and the motor of the card: `navigator.vibrate` on Android, on an iPhone the tick of a hidden switch (iOS 17.4 to 26.4; newer versions are silent), and on every machine the live card trembles (event `rumble`). The table says which sound of a game goes with which movement |
| `index.js` | `createDeck()`: taking and putting down, the whole screen, the fingers |
| `deck.css` | the ground under the card and the sign; comes as text with the script (`import css from './deck.css?text'`) |

- **Level.** A phone that allows it gives the whole screen and is locked level (Android). Elsewhere the picture is turned: `spin` in the pose of the
  live card (`studio.js`), lamp and shadow included, or the picture of the card before that has come (`flat.js`).
- **Fingers.** Each is a hand of its own, so two keys can be down. A thumb rolls from one arm of the cross to the next and from B to A; two arms at once
  only in a game in which one moves freely (`meta.pointer === 'move'`). Places near a key mean that key.
- Meanwhile the films stand still (event `cinema`), the areas do not change (event `deck`), and the card does not play by itself (`os.hand(true)`).
- The script is fetched a few seconds after the page is there, or with the first tap; it is in none of the budgets of the first view.

`node test/deck.mjs` tries it with fingers: the plan in some 2000 windows, the first screen in four languages, every key, two thumbs, rolling, all four
games, wheel, switch, talking, turning the phone, the whole screen, and every way back; `--only=live` with the live card (slow without a graphics chip).

## Sounds

The page is on from the start. A browser lets it be heard only after the first press, tap or key; what would have sounded before
that is left out, not caught up on. The switch in the bar mutes, the roller of the card is the volume (0 to 10, it begins at 6),
and who switches the sound off finds it off on the next page of the visit as well (`sessionStorage`, this tab only).

| Path | What |
|---|---|
| `src/js/sound.js` | the module: the audio of the browser, voices, rules, `click tick snap mark play` |
| `src/js/sound-map.js` | the sounds in numbers: written by `launch/studio/audio/sounds.py --page`, never by hand |
| `src/assets/sound/sounds.mp3` | what is played on instruments, fifteen sounds in one file (109 KB, 24 kHz, one channel) |

The masters, with a table and a preview, are in `launch/media/sounds/`. The same tool writes them and the two files here, so the
page sounds like the films: change a sound there and run it again.

**Two kinds.** Keys, steps, knocks and most sounds of the games are computed from short lists of parts (noise bursts, struck
bodies, a pulse voice, bars, moving air): no file, no waiting, and no two presses alike. What the glockenspiel and the felt piano
of the films play comes from the file. It is fetched with `load()` when nothing else is to be done (main.js), otherwise with the
first press, and unpacked after the first press; until then, without it and for readers who save data the same notes are computed.

```js
sound.click(down, key, soft)      // a b up down left right start select, or 'pill' for a wide key of the page
sound.tick(step); sound.snap(on)  // the roller, the power switch
sound.mark()                      // the four notes at the end of the films
sound.play(name, { n, soft })     // everything else; a name that does not exist is silent
sound.prepare('run')              // computes the sounds of a game ahead, in idle time
```

- **Card**: `talk` `talk-end` `written` (together the four notes of the mark), `type`, `page`, `request` `allow` `deny` `later`, `touch`, `save`, `sent` `message`, `joined`.
- **Games**: `step jump land take near hit over best place home count slot hundred friend bell splash dip wind cat`, `ping pulse ring window words full hush alarm`, `note tick lamp-on lamp-off flame puff door clang thunder think`.
  `n` says which one or how many: finds climb a scale of five notes, so that a run of them becomes a tune.
- **soft** below 0.5 is for what the card does by itself: a whisper, which fades from 8 to 20 seconds after the last press of a hand and is then silent.
- While somebody talks (`talk` to `talk-end`) only keys are heard. At most twelve voices, the same sound not twice within 28 ms, and a soft limit at -1 dB, however many there are.
- After thirty seconds without a sound, and in a hidden tab, the audio of the machine is let go.
- No sound is needed to understand anything: whatever is heard is also seen.

## Pictures and posters

Masters lie in `src/assets/img/` and `src/assets/img/life/`, 2000 to 2400 px wide. The build makes AVIF in several widths and one WebP for
the few browsers that do not read AVIF (cached in `.cache/img/`), and `picture()` writes `<picture>` with `sizes` worked out from the
layout: no picture is fetched larger than it is shown, and two pixels for each of the page are enough where a screen has three. Until a
master exists, a neutral placeholder stands in, and the build warns.

- **Photographs**, `src/assets/img/life/<name>.jpg`, named by the copy (`life.scenes[].pic`, with slot, hour, line and `alt`); three to six for
  a language, the same ones for all languages that change in place, others where a page is its own (Chinese). Beside each lies
  `<name>-4x5.jpg`, the upright picture for the strip on phones; where there is none, the build cuts one around the point that `photos.json` names
  (`focus`). The order of the rows follows from their number (`ROWS` in `page.mjs`);
  `config.json` -> `life.rows` may name another, for example `"6": [[1, 2], [3, 4, 5], [6, "film"]]`. A wide and an upright picture beside each
  other make the first row. The build takes three colours from each (its tone) and writes the record of generated content into the files
  (XMP: `TC260:AIGC` after GB 45438-2025, and the IPTC source type `compositeWithTrainedAlgorithmicMedia`). Renderings of the product
  carry none.
- **The booklet**, `src/assets/img/booklet/booklet-<lang>-<1..8>.png`, 1080 x 1440: written by `node tools/booklet.mjs` from `launch/posters/booklet/`
  (`text.js`: the words in four languages, `pages.js`, `pages.css`), together with `src/copy/booklet.json`, the same words for the ear. Encoded with full chroma,
  because of the small red letters.
- **The prints of the looks**, `src/assets/models/look-<look>.webp`, 1600 px wide, without loss: `node tools/prints.mjs` ("Stage areas and the scene").
- **Colour stills**, 3:2, 2400 x 1600: `colour-cream`, `colour-two-tone`, `colour-lilac-grey`, `colour-smoke`, rendered from the design
  data (`launch/studio/blender/colour_stills.py`). The page does not show them; its grounds, its keys and the light of the live card are measured on them.
- **Posters** of the card: `poster-hero`, `poster-gesture`, `poster-asks`, `poster-kindred`, `poster-privacy`, `poster-inside`, made by
  `node tools/posters.mjs [name ...]` with the live scene's own `Studio` (headless Chrome, drawn at twice the size and reduced).
  Transparent, with the card's shadow as black with alpha, so they lie on the ground of the band. The 4:3 frame is 1600 x 1200; the
  picture is larger where card or shadow leave the frame. So the poster under an area and the first frame of the live card are the same
  picture, and the change is not seen. In an area that is not 4:3 the frame stands in the middle, not the picture (`object-position` of
  `.slot__poster--wide`), as the live card does. A language with words of its own on the display has its own (`poster-<name>-<lang>`).
  Run the tool again after changing a pose in `scene/studio.js`, the models, the light or the materials, and with `--lang=zh` when the words on the display of the
  Chinese page change (`poster-gesture-zh`, `poster-asks-zh`). `--places` writes the sidecars only.
  `OUT=<dir>` writes them somewhere else, `CHROME=<path>` names the browser; all six take four to five minutes without a GPU.
  After a new pose also run `tools/optimise.mjs pack` and `board`: they leave out what no pose shows.
  The poster of the opening is the largest element of the first view (LCP).
- **Sidecar** `poster-<name>.json` (written by the tool): `{"frame": [x0, y0, x1, y1], "display": [[u, v], [u, v], [u, v], [u, v]],
  "window": [x0, y0, x1, y1, r, c]}`. `frame`: the 4:3 frame in the picture (0..1), when the picture is larger; the build then
  encodes the picture as many times wider and writes `sizes` to match, so that the card in it stays as sharp. `display`: the four
  corners of the display (0..1, clockwise from top left; two quads for Kindred). `window`: the window of the cover glass in the display's own picture as the camera of the pose sees it, one for each display (the print of the glass lies a
  little above the display; r: corner radius, c: the cut of the upper left corner, shares of its height). `parts`: where the names of the open view take hold.
  `sd`: `clip`, the shape in which the microSD card is seen, from the lip of its slot outward and along the edge that its shadow has in the end, and `way`, how
  far it has come out of the slot, shares of the 4:3 frame. With scripts but without the
  live card, the real display is mapped onto the poster there with a projective transform, drawn only inside the window, with
  a soft edge, its white at 241 of 255 like that of the live display (`.slot__display`). The poster of the opening shows the
  lock page without its clock: the clock is drawn over it with the reader's time, so no baked time jumps.
- **Layers.** Two posters come apart, as pictures of the same size over each other that together are the same as the whole:
  `poster-inside-back`, `-board`, `-front` (the open view), and `poster-privacy-sd` (the microSD card). The page uses them as soon as they
  lie beside the whole poster; until then it shows the whole one, still. Where the names of the parts take hold and how the
  microSD card comes out is in the sidecars.
- **Share picture** `og-<lang>` (1200 x 630, JPEG): made by the build from the poster of the opening on the sweep, with the
  start page on its display (the poster itself has no clock) and the headline of the language, nothing else.
- **Icons**: an SVG for browsers of today, `src/assets/icons/favicon.ico` (16, 32 and 48 px, drawn pixel by pixel, not scaled) and
  `apple-touch-icon.png` (180 px, no transparency) for all others, made by `tools/icons.mjs`.

## The films

Two films have sound and play when somebody presses their key: "Small things count.", 48 seconds, a picture of the wall, and "A real button", 21 seconds. Two move by
themselves, without sound. Their files lie in `src/assets/film/` (or in `FILM_DIR`):

| File | |
|---|---|
| `small-things-<lang>-16x9.mp4`, `small-things-<lang>-9x16.mp4` | the film, 1280 x 720 and 720 x 1280 (below 600 px of width) |
| `small-things-<lang>.vtt` | captions in the language of the page: the spoken words and the sounds that matter |
| `cover-16x9.jpg`, `cover-9x16.jpg` | the cover: in the wall, and on phones the lower three quarters of the upright one; without them the first photograph stands in |
| `small-things-<lang>-<ratio>.av1.mp4` | the same in AV1, half as large, offered first; not needed |
| `real-button-<lang>-<ratio>.mp4`, `.av1.mp4` | "A real button", 1600 x 900 and 810 x 1440; its words stand in the picture |
| `real-button-loop-<ratio>.mp4`, `.av1.mp4`, `.jpg` | the keys A and B, there and back; the ground of the section "A real button"; `.jpg`: the first picture |
| `nine-looks-<ratio>.mp4`, `.av1.mp4`, `.jpg`; `nine-looks.json` | one card turns through nine looks; `.json`: when each look is there, in seconds (the film has a key frame at each of these moments) |

A language can have another film: `config.json` -> `film.names` gives the beginning of its file names (`<name>-<lang>-16x9.mp4`,
covers `<name>-<lang>-16x9.jpg`), and `film.subtitled` names the languages whose film carries its subtitles in the picture, so that no
`.vtt` is asked for.

The last three are made by `launch/studio/films/site/web.py` from the films of the campaign, the Chinese film `save-60-zh` by `save.py` beside it from the masters
of the release. No film of the page has a notice under its last picture: that stands in the foot of the page.

Covers and captions are in the repository. The video files are attached to the release
[`launch-2026-12`](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12) as `small-things-web.zip` (about 50 MB) and `real-button-web.zip` (about 20 MB); unpack them here.

Since 2026-12-28 no mirror is named: the page brings its films and the speech model itself. If mirrors are named again, the player of a release build asks the mirrors in `config.json` -> `film.mirrors` first and our own
host when a mirror does not answer (`ownFirst`: languages for which it is the other way round). `node build.mjs --redirect` writes the films
in the same places for the mirror; publish it before the page, and name the mirrors in the privacy notice.

A cover may be light or dark: the build looks at its lower left corner. On a light one the key stands there and its words are set in ink, on a dark one
they stand at the lower right in white, over a veil; between 600 and 1200 px the cover is small, and they stand under it. A cover whose file carries the
record of generated content keeps it; a rendering of the product has none.

The key of a film opens it in a dialog as large as the window (`src/js/ui/film.js`, `.cinema` in `sections.css`), with the player of the
browser; Escape, the key at the corner and a press beside the film close it. Nothing with sound plays by itself, and before the reader presses the key
only the cover is fetched. A language whose files are not complete gets a wall of pictures alone, and the build warns. Without
scripts the browser's own player stands there. These videos count for no budget; their covers do. The films that move by themselves are asked for when the reader is less than a window
away, from our own host alone, and have a budget of their own (`reels`).

## Licence notices

`dist/licenses.txt` names the software and the fonts that go out with the page and carries their licence texts, read from
`node_modules/<package>/LICENSE` and `src/assets/fonts/`. The privacy page links to it. Add a line in `build.mjs` when a part is added.

## Form

`POST` to `config.json` -> `form.endpoint` with `email`, `consent=yes`, `consent_version`, `language`, `source`, `elapsed`, the colour where one was
chosen, and the honeypot `form.honeypot` (`website`). With scripts (`src/js/form.js`, the first script of the page) the form sends
`Accept: application/json` and reads `{ ok, state, field }`; without, the service answers `303` to `<site>/<lang>/list/<state>/`, which the build
makes from `mail-<lang>.json` `pages`. The form stands in the first screen and at the end, and is one: what is typed or said in one stands in the other.

What it shows is a class on the form; it keeps its height in every state, so nothing under it moves:

| class | |
|---|---|
| `is-wrong` | no address, or none that could be one: the field shakes its head (280 ms), the reason stands in the line above it until the next letter |
| `is-sending` | the key is down. `is-long`: it takes longer than 300 ms, so the five lamps run in it, for 500 ms at least |
| `is-told` | too many tries, no network, a fault of ours: said in the place of the small print. The address stays, the key can be pressed again |
| `is-done`, `is-joined` | a check in the key; it flies into a small face, the face shuts its eyes with joy, and the thanks stand in the place of the form |

Everything it can say is said in the language on the page, also when that changes afterwards, and what is sent (`language`, `source`,
`consent_version`) belongs to it. The service takes a form that arrives within 800 ms for a machine's and answers `400` with `field: "retry"`; so the page
sends at the earliest one second after it was shown, and once more when it is asked to. A request that takes more than 15 s counts as a fault of the network. An address
that has been written to in this visit is not sent a second time.

A page can be painted while it is still on its way, and the words of the first screen stand in the middle of its height or under the card: they would jump when
the rest arrives. So they wait for the whole form and the place of the card, a second at most (`signup.css`, `on-its-way`).

**While `form.endpoint` is empty the list is kept by hand.** The page then shows no fields: the key is a link to a ready-made
mail to `company.email` with the request, the chosen colour (added by `form.js`) and the words of the consent
(`form.byMail.*`, `form.consent`), and the address stands beside it for readers without a mail program. The privacy notice
says how such mails are treated (`byMail` in the section on the list), and who delivers the page and runs the mailbox (`insteadByMail`). Whoever reads the mailbox keeps those promises: use the
mails for the list only, take a sender off when asked, and delete the first mail once the address has been confirmed through
the service. As soon as an endpoint is set, the form comes back by itself. Without an address, too (a copy of the page made
by somebody else), the key is disabled in the plain HTML and the form says from the start that the list is not open (first
sentence of `form.states.closed`); with scripts the fields are checked, and the second sentence follows: nothing was sent or saved.

## Budgets (config.json)

| | limit | English page, 1280 x 800 |
|---|---|---|
| `critical`: HTML with inline CSS and boot, Inter, the poster of the opening | 94 KB | 92 KB |
| `firstView`: everything until the card lives: also `form.js`, `main.js`, the engine, `case.glb`, `print.png`, the poster of the gesture | 600 KB | 588 KB |
| `page`: the page read to its end, with every picture at the width it is shown | 1600 KB | 1002 KB |
| `photos.laptop`, `photos.phone`: the photographs alone, at 1280 px and one pixel each, at 390 px and three | 230 KB, 350 KB | 118 KB, 290 KB |
| `reels`: the films that move by themselves, 16:9, AV1 | 1024 KB | 498 KB |
| `words`: visible words | 320, 350, 350, 540 (en, fr, es, zh) | 304, 308, 308, 477 |

The build counts what a browser would fetch for the given window, from the `srcset` and `sizes` of the finished page. Speech files, games,
sounds and the film are fetched when somebody asks for them and count for none of these.

## Checks

`node test/check.mjs` opens the built page in headless Chrome, one browser, one page at a time. With the posters in place of the live card
(`?poster`), in every language and at widths from 320 to 2560 px: nothing runs out of the window, no text is lost or cut off, targets are
44 px, no text is smaller than 16 px, headings follow each other, pictures have their words, the display lies on the display of its
poster, rows of the wall end flush; the keys "Hold A" and "Play" go down and lift, the words of the gesture light with their steps, the
request is answered by mouse and by keyboard, the booklet is turned, a look goes with both forms, the films open and close, the
page reads without scripts, with reduced motion and without WebGL, and nothing moves when the document comes in pieces. `--only=layout`, `use`,
`plain` or `live` runs one part, `--w=390,1280` some windows. `--live` adds the live card (slow without a graphics chip). `CHROME=<path>`
names the browser; the default is the newest headless shell that Playwright has installed.

`node test/stage.mjs` looks at every frame of the live card at 1280 and 390 px, with a chip that costs nothing (the draw calls are left out, so it is quick without a
graphics chip too): one card, in one area, at its place, and no picture while the page moves; the scenes end and then nothing is drawn; somebody turns
back half-way, jumps, uses the wheel, changes the window, plays and leaves; the tab is hidden; the browser takes the context away. `--cut` compares, in real
pictures, the last one with the poster and the first one with the live card in each area (95 % of the pixels within 8 of 255, no shift). `--w=768,1440` other windows,
`--still` less motion.

`node test/ui.mjs` tries the interface, with a mouse at 1280 px and with a finger at 390 px: languages by keyboard and by hand, the form in all its states and
with a service that is busy, slow or gone, pages that break off or come in two pieces, no script, reduced motion, targets of 44 px, nothing that shifts, films, the booklet by hand, the looks, signs. `node test/deck.mjs` the card in the hands
on phones and tablets, with several fingers at a time. `node test/words.mjs`
goes through the languages and compares the page, element by element, with one that was opened in that language, then goes back, forward and reloads. Both answer
for the list service themselves: nothing leaves the machine, whatever `form.endpoint` says. `--firefox` and `--webkit` take these browsers in place of Chrome
(`npx playwright-core install firefox webkit`).

`node test/lines-zh.mjs [--width=390,1280] [--page=/zh/]`: where the lines of the Chinese pages end (landing page, privacy page, the seven answers of the list, 404) in 21 widths.
