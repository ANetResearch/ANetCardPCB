# Life card maker (人生卡片)

A self-contained web component with which a visitor makes one life card: a pixel scene, a title, a date, one line, a
number, a colour and a style. The preview is live; the card can be saved as PNG in 1080 x 1440 (3:4) and 1080 x 1920
(9:16) with the campaign line. Everything happens in the browser: nothing is uploaded, nothing is stored, no cookies.

```html
<script type="module" src="maker/maker.js"></script>
<life-card-maker lang="zh" url="card.agentnetwork.org.cn"></life-card-maker>
```

* `lang`: `zh` or `en`; it may change at any time (texts the visitor has not touched follow the language).
* `url` (optional): the address printed in small pixel type under the campaign line of the saved picture. The campaign page
  gives the address of the product, `card.agentnetwork.org.cn`. Without it, no address is printed.

The element loads its own style sheet, scenes and fonts relative to `maker.js`, so the folder can be placed anywhere. It
fires `card-saved` (`detail: {ratio, size}`) after an export. `index.html` is a demo with a language switch (`?lang=en`).

**Before embedding:** the maker itself sets no cookie and stores nothing, and it says so on screen (“不上传，不留存，不使用
Cookie”). That sentence is true on the host page only if the host page also sets no cookies and loads no tracker.

| File | Content |
|---|---|
| `maker.js` | The card drawing (also used by the posters in `posters/cards/`) and the `<life-card-maker>` element |
| `maker.css` | Style of the element (inside its shadow root) and of the demo page |
| `scenes/*.png` | 24 scenes, 204 x 128 pixels, one shared palette of 44 colours (`scenes/palette.json`) |
| `fonts/card-pixel-core.woff2` | Fusion Pixel 12 px: GB 2312 levels 1 and 2, Latin, punctuation (always loaded, about 233 KB) |
| `fonts/card-pixel-ext.woff2` | Fusion Pixel 12 px: the other CJK unified ideographs of the font (loaded only when a text needs one, about 414 KB) |
| `fonts/coverage.js` | Which characters the two font files hold |
| `fonts/OFL.txt` | License of the pixel font |
| `wordmark.svg` | Wordmark for the exported picture |
| `faces.mjs` | The example cards at their own size, for the film of the series |

## How the card is drawn

The card is a picture of 228 x 272 of its own pixels with the upper left corner cut at 45 degrees, as on ANet Card. Text
is drawn with the pixel font at exactly 12 px and turned into hard pixels, then enlarged by whole numbers only, with image
smoothing off; the preview uses the largest whole enlargement that fits its box, in device pixels.

The title is set at twice the size while it fits on two lines and leaves room for the line; when the line would otherwise
be cut, the title is set small first. Lines break as evenly as possible, after punctuation where possible, and in Chinese
between words where the browser can tell them apart (`Intl.Segmenter`). The fields take at most what fits at the small
title size (Chinese: title 24, date 17, line 48 characters; English: 40, 32, 96) and show how much is left. Text that
still does not fit (wide letters) is cut at a word, ended with an ellipsis and broken again evenly; the maker says so
beside the field and under the preview. Characters that the pixel font does not hold (emoji, rare characters) become □,
and the maker says so.

The styles: cartridge (cream face), night (dark face) and two-tone (the scene printed in ink and wine as in a manual:
five tones by lightness, a quarter of the picture left as paper).

## Phones

On narrow screens the order is heading, preview, fields, saving. The preview stays at the top of the screen while the
fields scroll under it, at most two fifths of the visible height (it gets smaller while the keyboard is open). After saving,
the picture itself is shown under the buttons: in-app browsers (WeChat, Weibo, Xiaohongshu, Douyin, QQ) mostly ignore
downloads, so there the maker shows only the picture with “长按图片，保存到相册。” / “Press and hold the picture to save it.”;
elsewhere it downloads the file and shows the picture as well.

## The saved picture

* 3:4: the card at four times its size, the campaign line, the address if given, the wordmark at the lower left and the
  label at the lower right.
* 9:16: the label at the upper right 270 px from the top, the card under it; card and label lie between 263 and 1500 px,
  outside the parts that the apps cover; line, address and wordmark follow under the card.
* The label “AI 生成” / “AI-generated” is drawn in pixel letters at 7 times: the capitals are 63 px high (5.8 % of the short
  side), 生成 77 px.
* A PNG text record `AIGC` (GB 45438-2025, annex E): Label 1, ContentProducer “ANetResearch life card maker”, and a
  ProduceID made in the browser (`crypto.randomUUID`) for every exported picture.

## Notices

* The scenes were generated with an image model and reduced to a fixed pixel grid and palette by
  `posters/cards/tools/scenes.py` (a few pixels set by hand in code). The maker says so on screen.
* People and stories on the example cards are fictional.

## Pixel font

Fusion Pixel Font by TakWolf, https://github.com/TakWolf/fusion-pixel-font, licensed under the SIL Open Font License,
Version 1.1 (`fonts/OFL.txt`). The two files are subsets of `fusion-pixel-12px-proportional-zh_hans.ttf`, made with
`posters/cards/tools/font.py`; the license travels with them. The font has no glyph for 36 rare characters of GB 2312
level 2 (for example 鼗衮郄芪茚); they become □.

## Tests

`posters/cards/tools/maker-test.mjs` opens the demo at 360 x 740 and 390 x 844 (phones) and 1440 x 900 (desktop) in
Chromium, uses the keyboard, long and overlong text, characters outside the font and both exports, and checks the page
width against the screen, the sticky preview, the picture shown after saving, sizes, the AIGC record, errors, storage and
requests outside the page. With `--firefox` it runs a narrow and a wide window in Firefox. WebKit is not installed on the
build machine; Safari and the in-app browsers have not been tested on a device.
