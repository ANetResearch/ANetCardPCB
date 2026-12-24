# Posters

A poster is an HTML page that receives language and ratio. `../posters/render.mjs` opens it in the pinned browser and writes PNG and JPEG at double size. One source gives both languages and all ratios.

```bash
node ../posters/render.mjs ../posters/<series> "$LAUNCH_OUT/posters/<series>"                         # the whole series
node ../posters/render.mjs ../posters/<series> "$LAUNCH_OUT/posters/<series>" life-press,life-door-zh-3x4 --scale=1     # some items, or one file, quickly
```

It ends with an error if a file is missing, if the page throws an error, or if a title, lead, label or wordmark leaves its box.

## A series

`posters/<series>/posters.json` lists what exists:

```json
{"series": "life", "items": [{"id": "life-press", "page": "press.html", "langs": ["zh", "en"], "ratios": ["3x4", "9x16", "1x1", "4x5", "16x9"],
  "title": {"zh": "按 A，存下这一刻", "en": "Press A. Save this moment."}, "alt": {"zh": "一双成年人的手捧着 ANet Card，……", "en": "An adult's two hands hold ANet Card, …"}}]}
```

`title` and `alt` go into the manifest and to the page. `alt` describes what is seen, for a person who does not see it.

Paths inside a page: `/base.css`, `/fonts.css`, `/photo.js`, `/art/` (surfaces and wordmarks of `studio/art`), `/g/` (generated material, `$LAUNCH_ROOT`), and `/<series>/…` for files of the series. `window.P` holds
`{lang, ratio}`; the root element carries `lang` and `data-ratio`, so that styles can use them. If a page needs time to draw, it sets `window.ready` to a promise.

## Measures: `posters/base.css`

- Every size is a multiple of `--u`, one hundredth of the shorter side. Nothing is written in pixels.
- Margins 6.2u. In 9:16 everything that has to be read is placed between 13.5 % and 78 % of the height.
- To begin with: title 8.8u in Chinese and 8.6u in English, lead 3.5u, small text 2.5u, notice 1.6u. The label is 5.8u and stays so.
- `.slot` and `.pix` use Fusion Pixel in whole multiples of 12 pixels (`--p` is one pixel of the font). A fraction makes it soft.
- The upper left corner of every picture is cut at 45 degrees, as on the case.
- Colours: cream `#E9E2D3`, paper `#F3EEE3`, shell `#CFC7B8`, ink `#17181B`, and wine `#8E2643` for one accent.

## One photograph and one sentence: `posters/photo.js`

The key visual is one call; the series `life` uses the same idea with its own `life.js`:

```html
<script src="/photo.js"></script><script>
photo({ fine: true,
  pic: { tall: '/g/stills/sing-9x16-{lang}.png', wide: '/g/stills/sing-16x9-{lang}.png' },
  at: { '3x4': [47, 50], '9x16': -7.6 }, ends: { '9x16': 57.6 },
  zh: { slot: '存档 4　2026', h: '人生没有读档。|但可以存档。', l: '一九八八年唱到一半的歌，|今天唱完了。' },
  en: { slot: 'SLOT 4  2026', h: 'You can’t reload a life.|You can save it.', l: 'The song she left half-sung in 1988,|finished today.' } });
</script>
```

`at` moves the crop, `ends` says where the product ends in the upright format, so that the words begin below it. `note` chooses the notice (`scene`, `render`, `people`), `aiAt` the corner of the label.

## Rules of the sheet

- One picture, one thought. The sentence says what the picture does not show.
- The product is never covered, by type least of all. The label is never placed on a face.
- The large pictures come from `film/stills.py` at 3840 × 2160 and 2160 × 3840. A generated picture of 2048 pixels looks soft when it is enlarged almost twice: crop less, or generate and render it larger.
- Every sheet carries the notice; sheets with GBA in their words carry the trademark notice as well. Versions for paid placements have `-ad` in their name and name no third party.
- Chinese titles are set by hand: break them with `|` after a phrase, never inside a word.

## Checks

```bash
node ../posters/cards/tools/check.mjs           # label measured on its characters, nothing over a card
node ../posters/world/check.mjs                 # label, wraps, lowest line of the title in 9:16
node ../posters/product/tools/check.mjs         # gaps, smallest type
```

Then open the pictures: at the size of a phone first, afterwards at full size. Compare the two languages side by side; a title that is right in Chinese often needs another size in English.

## Record of generated content

The files that `render.mjs` writes carry the visible label where one is needed, but no record inside the file. `../media/index.py` writes the record into the pictures of the campaign page, `../media/pack.py` into the archives of the release
and `../media/press.py` into the press kit. Publish only files from these three places, never from `$LAUNCH_OUT/posters`.

## Booklet

`node ../posters/manual/pdf.mjs <out>` prints the eight pages as A6, `python3 ../posters/manual/pdfjoin.py <out>` joins them and checks the fonts. The drawings are made from the meshes of the case
(`posters/manual/lineart/make.sh`), not drawn by hand.
