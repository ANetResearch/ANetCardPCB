# Series "cards": 人生卡片 / Life cards

Twelve cards in Chinese and twelve in English, each as a poster in 3:4, 4:5 and 9:16; the collection of twelve in 3:4,
1:1 and 16:9; and the cards on paper around the ANet Card, on a table, in all five formats. All people and stories are
fictional examples.

**The ids pair formats, not memories.** The English cards are their own memories, not translations: `cards-01` is
第一次骑车 in Chinese and “The dog came too” in English. A page with a language switch must not present the two as one
item in two languages.

| File | Content |
|---|---|
| `cards.js` | The 24 cards (scene, title, date, line, colour, style) and the layout of both pages, with a guard that fails the render when text runs into a card, into other text or off the sheet |
| `card.html#NN`, `all.html` | One card (the same size on every format, card and label as one centred block); the collection |
| `table.html`, `img` | The still “cards on the table” with the sheet of the photographs (`../photo.js`): one rendering for 9:16, one for the other formats, per language |
| `cards.css` | Layout of the sheet around the cards (base.css stays as it is) |
| `posters.json` | Written by `tools/list.py` from `cards.js`: ids, ratios, titles and alt texts in both languages (alt texts describe the final pictures) |
| `maker` | Link to `../../page/maker`: the cards on the posters are drawn by the maker's own code and scenes. Where links are not kept, copy the folder instead |
| `tools/scenes.py` | Raw drawings to true pixels: 204 x 128, one palette of 44 colours, detail boxes for handwriting, fixes by hand (eyes, mouths, pencil marks) |
| `tools/table.py` | The still in Blender: cards from the pictures of the maker, pencil, ANet Card, walnut table, window light |
| `tools/aigc.py` | Writes the implicit AIGC record into the rendered PNG (tEXt) and JPG (XMP `TC260:AIGC`) files; `--check` lists them |
| `tools/check.mjs` | Measures the label of generated content on its glyphs and runs the layout guard on one page of every layout |
| `tools/font.py` | Fusion Pixel 12 px cut into the two WOFF2 files of the maker, with its coverage table |
| `tools/maker-test.mjs` | Phone (360 and 390 px) and desktop test of the maker (Playwright); `--firefox` for Firefox |

```sh
source env.sh
python3 studio/ai/batch.py studio/ai/prompts/cards.json <raw>           # drawings, 2016 x 1344
python3 studio/ai/batch.py studio/ai/prompts/cards-fix.json <raw>       # the scene 'bike' drawn again (bike-far-b.png is used)
python3 posters/cards/tools/scenes.py <raw> page/maker/scenes            # true pixels (palette.json is kept once made)
python3 posters/cards/tools/list.py                                      # posters.json
node posters/render.mjs posters/cards $LAUNCH_OUT/posters/cards --scale=2
python3 posters/cards/tools/aigc.py $LAUNCH_OUT/posters/cards            # after every render
node posters/cards/tools/check.mjs
```

## Notices

The pixel scenes were generated with an image model (gpt-image-2.6-sunburst), then reduced by `tools/scenes.py` to a
fixed pixel grid and palette; a few pixels were set by hand in code (eyes, mouths, pencil marks, a screen). Every poster
carries the label “AI 生成” / “AI-generated” in the size of base.css, 5 % of the short side or more on the glyphs
(`tools/check.mjs`; measured as in all series: in Chinese 生, in English the whole word). On a single card the label stands
upright in the right margin, like the credit of a photograph; on the square collection it stands at the lower right. The notice in
small print: “含人工智能生成内容：像素场景由图像模型生成，再由程序缩成像素网格、统一配色。卡片为示例，人物与故事均为虚构。” /
“Contains AI-generated content: pixel scenes generated with an image model, then reduced to a fixed pixel grid and palette.
Example cards; people and stories are fictional.”
The files carry one AIGC record each (`tools/aigc.py`).

The posters do not show an address. Posts that use them carry the link to the maker.
