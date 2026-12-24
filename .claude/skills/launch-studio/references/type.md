# Type layer: `film/type.py`

The type of a film is one HTML page with a paused GSAP timeline, rendered by HyperFrames as transparent pictures and laid over the film by `film.py`.
All sizes and positions are kept in one table, `LAYOUT`, for every ratio. Change a size there and nowhere else.

```bash
python3 film/type.py films/save.json 60 zh 16x9 "$LAUNCH_OUT/type/save" --html      # writes the page only; open index.html
python3 film/typecheck.py films/exports.json "$LAUNCH_OUT/typecheck" --only=save --lines
```

## Kinds

Every entry has `k`, `at`, `to` and the words as `zh` and `en`. An entry with one language appears only in that language, so both versions can have their own times.

| `k` | Use | Options |
|---|---|---|
| `sub` | Spoken words | `side: true`: in 16:9 at the lower left, when the product stands at the lower edge |
| `slot` | Save slot or record, typed in pixel letters in an ink box with cut corner | `n`: number of the slot ("存档 1", "SLOT 1"), `live: true`: blinking mark |
| `ai` | The label of generated content. The words are fixed | moves below the slot if both do not fit into one row |
| `cap` | A fact beside the product | `pos`: `low`, `top`, `lowc`, `right`; `on`: `dark` or `light` ground |
| `big` | A statement | `pos`: `low`, `top`, `mid`, `centre`, `lowc`; `on` |
| `pix` | A line in pixel letters | `style` |
| `end` | The closing: a list with the call, further lines, and the small print as last entry | `delay` (0.45 s), `static: true` for a loop |

`only: ["16x9", "3x4"]` limits an entry to these ratios. Movement is fixed: subtitles fade within 0.22 s, statements and the closing rise behind an edge within 0.6 s, pixel letters
appear one by one. Do not add other movement.

## Line breaks

- `|` breaks the line. In a `sub` it does so only in the narrow ratios; 16:9 keeps one line, except with `side`.
- `¦` marks a place where the line may break if it is too long. Without it a browser may split a Chinese name.
- Names such as "GBA SP" or "3D rendering" are kept together (`bind`). Add a new name there.

## Sizes

| Ratio | Subtitle zh / en | Closing zh / en | Label | Rows begin at | Subtitles end at |
|---|---|---|---|---|---|
| 16:9 | 50 / 47 | 76 / 74 | 60 | 64 | 1040 of 1080 |
| 9:16 | 60 / 56 | 84 / 74 | 60 | 262 | 1488 of 1920 |
| 3:4 | 52 / 48 | 74 / 70 | 60 | 70 | 1348 of 1440 |
| 4:5 | 50 / 46 | 72 / 68 | 60 | 66 | 1266 of 1350 |
| 1:1 | 46 / 43 | 68 / 64 | 60 | 58 | in the dark band below the picture |

In 9:16 nothing that has to be read is placed above 260 or below 1500 pixels, apart from the small print: buttons and captions of the apps cover those zones.

The label is 60 pixels because the rule measures the characters: 60 pixels of type give characters of 56 to 57 pixels, 5 % of 1080 are 54. A type size of 54 pixels fails.

## Reading time

In the finished films half of all lines need less than 3 Chinese or 10 English characters a second. Up to 5 and 18 is acceptable for one short sentence that is also spoken. A line that nobody speaks needs more time than
a spoken one. If a line is too fast, shorten the words, not the pause after it.

## Voice of the texts

Chinese and English are written on their own. A subtitle says what is heard; a slot gives a year; a caption gives a fact from `facts.md`. No exclamation marks except where
somebody calls out in a spoken line, no emoji, no superlatives.

## Checks

`typecheck.py` ends with `0 leave the picture, 0 touch`. With `--lines` it prints every line that breaks by itself; read them all, in Chinese above all. Then look at stills: a line can be inside the picture and still
cover a face, a hand or the display.
