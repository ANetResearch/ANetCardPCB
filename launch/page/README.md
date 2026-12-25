# Campaign page

The page of the launch campaign of ANet Card, published at
<https://anetresearch.github.io/ANetCardPCB/launch/> (Chinese) and
<https://anetresearch.github.io/ANetCardPCB/launch/en/> (English). It is a static site: no server, no cookies, no requests to
other hosts. It holds the whole campaign in two halves, like the two sides of a cassette. The product itself and the waiting
list have their own page, <https://card.agentnetwork.org.cn/>; every general link leads there.

| Side | For whom | Sections, each with a fixed address |
|---|---|---|
| A, to watch | Visitors, partners, press | `#save` main film, `#films`, `#posters`, `#cards` maker of life cards, `#booklet`, `#music`, `#sounds`, `#making` |
| B, to work with | The people who post | `#plan`, `#calendar`, `#copy`, `#rules`, `#downloads` |

## Build

Run in `launch/`, with the environment of the studio (`source studio/env.sh`, see [`../studio/README.md`](../studio/README.md)):

```bash
python3 media/index.py <finished films and posters> <out> --release=<address of the release files>
python3 page/build.py <out>
node page/check.mjs <out>
node page/serve.mjs <out> 8080
```

1. `index.py` puts `films/`, `posters/` and `music/` into the output folder and writes `media/manifest.json`.
2. `build.py` writes everything else. It needs Python 3.10 with Jinja2 and Pillow, and ffmpeg for the films whose tile on the
   wall is a moment from the film (`still` in `content/films.json`) and not its cover. It reads `media/manifest.json`, `media/sounds/`, `plan/`,
   `copy/copy.json`, `media/subtitles/` and the titles in `posters/world/`; build again whenever one of them changes. Any number
   of films may be ready: the page shows those that exist.
3. `check.mjs` opens the built page in Chromium (`CHROME`, with Playwright from `LAUNCH_NODE`) in both languages at 390, 820 and
   1440 pixels and at ten other window sizes: errors, missing files, weight of the first view, layout shifts, every address below,
   film, filters, viewer, exports, copy buttons, print, and the words, prices and links that may not stand on the page. It takes a few minutes. `--only=calendar` runs the tests with that word in
   their name, `--shots=<folder>` keeps a picture of what was missing.
4. `serve.mjs` is a local server that answers byte ranges, without which a film cannot be searched.

Lines that `build.py` prints with `note:` want attention: a film that the calendar or a text expects and that is not finished, a
calendar entry without translation (`content/calendar.json`), a character that the fonts do not hold (`fonts/make.py`).

The links to masters, picture archives and press kits lead into the GitHub release and work as soon as it is published.

## Addresses

Every state worth passing on has an address of its own.

| Address | Leads to |
|---|---|
| `#films/save-60`, `#films/save-60-en-9x16` | A film; a short name finds the version in the language of the page |
| `#posters/life-door`, `#posters/life-door-zh-4x5` | A picture |
| `#plan/6`, `#plan/6.4`, `#plan/a` | A chapter, a section, an appendix of the plan |
| `#calendar?d=2027-01-18&c=x&l=en&p=1` | The calendar with date of the premiere, channel, language, placement (`1` paid, `0` organic) |
| `#calendar?g=O&s=2027-04-05` | A sequence without a date of its own, counted from the day given: `P` the photographs are done, `O` orders open, `L` first deliveries |
| `#calendar?day=0` | A day |
| `#copy/zh-xiaohongshu-01`, `#copy?c=x&l=en&q=1988` | A text; a search |
| `#rules/paid`, `#downloads/covers` | A part of the rules or of the downloads |

In the sounds the arrow keys lead from one to the next, space or Enter plays; pressed again, a key plays its next variant and a scale its next step.

Keys: `A` and `B` turn the tape, and a line in the foot of the page switches them off; in the viewer the arrow keys move on and Esc
closes. The viewer walks through what it was opened from: the filtered wall, a series, or the pictures of one calendar entry.

## Files

| Path | Content |
|---|---|
| `content/text.txt` | Every short text in both languages, one entry per key |
| `content/zh/`, `content/en/` | Longer texts: idea, making, rules, downloads |
| `content/*.json` | One line per film, series of pictures and the table of covers, chapters and years of the main film, names, notices, AI declarations by platform, translations of the calendar |
| `templates/`, `styles/`, `scripts/` | The page. Styles are joined in the order of their numbers; scripts are ES modules and load with the tool that needs them |
| `marktext.py` | Turns the plan into HTML and links its chapters, texts, films and pictures |
| `fonts/` | Inter, Noto Sans SC and Fusion Pixel, cut down to the characters in use by `make.py`; licenses beside them |
| `pictures/` | Hero, the four years, the three steps; cut by `make.py` from finished stills |
| `maker/` | The maker of life cards, a component of its own with its own README |
| `booklet/` | The booklet as A6 PDF, written by `../posters/manual/pdf.mjs` and `pdfjoin.py`. To be made again when a page of the booklet changes; without it the page offers the single pages |

## Signs

Every sign is drawn; no character of a font and no emoji stands for one (`check.mjs` looks for them).

- What opens, turns or leads on has a line on a grid of 24 with one pen and round ends, the same family as on the page of the product: `{{ m.sign('down') }}` in the templates (`macros.html`), outlines of Lucide. `flips` turns the sign
  round while the part it belongs to is open.
- In the sounds a sign changes with what its key does next: play into stop, download into done (`become()` in `scripts/sounds.js`: the same points, moved; at once with reduced motion).
- The cursor of a menu and the sign of a film are the triangle of the save dialogue, nine by nine of its pixels: `--tri` in `styles/1-base.css`, `--q` is the size of one pixel. In a text ("▶ 是　　否") the triangle is a character like the words beside it.

## Rules this page keeps

* The label “AI 生成” or “AI-generated” in a picture is never cropped or covered. Where a picture is too small to read it, the
  page says it in words beside the picture.
* Notices stand once: at the foot of the page for its own pictures, beside the scene films for those.
* No price stands anywhere, in either language; `check.mjs` looks for one in the page, the plan, the calendar and the texts. The field `[price]` of the opening mail is allowed.
* The product is described on its own page. Here it gets one paragraph, in the foot, and the link.
* Pixel letters appear only in whole multiples of their 12-pixel grid, also on displays with a fractional scale (`scripts/side.js`).
* Headings and the texts of side A use the fonts of the page; the long Chinese texts of the tools use the fonts of the system.
* Nothing is generated at run time and nothing is stored: a date or a filter lives in the address.
