# Launch studio

Tools that make the campaign of ANet Card: pictures, films, music, posters. Everything runs from the command line on a
headless Linux machine. The rules of content stand in [../brief/facts.md](../brief/facts.md) (what may be said) and
[../brief/direction.md](../brief/direction.md) (how it looks and sounds).

## The one rule

People, rooms and light may come from a model. **The product never does.** Wherever the front of the card is visible, the
card is rendered from the design data of this repository (board, enclosure, firmware pages) and laid over the picture.

## How a scene is made

| Step | Tool | Result |
|---|---|---|
| 1. Layout | `blender/shot.py --mode ref` with a camera from `blender/shots.json` | Render with the exact card and grey stand-ins of life size. This keeps the true scale: the card is as large as an audio cassette. |
| 2. Scene | `ai/batch.py prompts/*.json` (`kind: image`) | The model paints the real place around the layout. |
| 3. Fit | `film/align.py`, or `film/pose.py` if the model moved the device | Offset below one pixel, or a camera solved from the picture. `pose.py --place` sets a straight camera from a measured position and scale. |
| 4. Layers | `blender/shot.py --mode layers` | Card without lights, light of the LEDs, light of the display, shadow, key travel, in scene-linear EXR. |
| 5. Motion | `ai/batch.py` (`kind: video`, camera locked) | The scene moves, the device stands still. |
| 6. Card | `film/cardshot.py film/cards.json <name>` | The exact card in the light of the scene, with firmware pages, lights and pressed keys in time, hands in front. |
| 7. Cut | `film/film.py films/<film>.json <cut> <zh, en or zh,en> <ratio>` | Picture, dissolves, type, grain, sound, -14 LUFS, BT.709. |

Hand-held pictures need one step more: the exact card is laid over the generated picture (`film/comp.py`), and this montage
goes back to the image model with the request to repair only the contact between fingers and case.

### People who speak or sing

The mouth has to fit the voice. The voice is made first (`ai/`, `audio/cut.py`; a sung line also passes `audio/sing.py`, which
moves every note to its pitch), then the picture is moved by it: a job with `"drive": "../audio/x.mp3"` hands first frame and
sound to a voice-driven video model (`wan2.7-i2v`, one take of at most 15 s). These clips come with 30 frames per second;
`film/retime.py` brings them to 24 with optical flow. The device stands still within a tenth of a pixel, so step 6 works
as always.

### Scenes with their own sound

The short ads are single scenes of about 15 s from MiniMax H3 (`prompts/h3-zh.json`, `h3-en.json`), with picture, dialogue and
room from one run. `films/dialogue.json` holds the measured times of every line; `audio/dialogue.py` levels the lines against each
other, cleans the noise slightly and lets the room tone go on after the last word. In these scenes the card is small and seen
from the side; the exact card follows in the closing shot.

### The film of the life cards

`films/make_cards.py` holds the times of both languages (which card, when the camera arrives and leaves, which words, which
room). From it come the edit list, the way of the camera and the chords of the music. `../page/maker/faces.mjs` writes the
cards at their own size with the code of the card maker, `pixel/memories.py` adds steam, rain and candlelight in whole
pixels, and `blender/cardfilm.py` renders the table: one day of light along seven places, the last of them the ANet Card.

```bash
python3 films/make_cards.py && python3 audio/score.py cards45zh,cards45en gen/music
node ../page/maker/faces.mjs gen/faces
<blender>/5.2/python/bin/python3.13 blender/cardfilm.py faces --faces gen/faces --lang zh --out gen/seq --assets gen/assets
blender -b --factory-startup -P blender/cardfilm.py -- --assets gen/assets --faces gen/seq --lang zh --ratio 16x9 --out frames
blender -b --factory-startup -P blender/cgfilm.py -- --encode frames --video gen/cards/lifecards-16x9-zh.mp4 --crf 14
```

### The film for the overseas page

"Small things" (48 and 15 seconds, wide and upright, English, French, Spanish) has its own edit list, type page and build script in
[films/overseas/](films/overseas/README.md), with the sound in `audio/overseas.py`, `diary.py`, `rooms.py` and `laydown.py`. The
masters are in the release; the page plays the light versions.

### Product films

`blender/cgfilms.py` describes them as data (camera, light, key travel, exploded view on a time line), `blender/cgfilm.py`
renders them, `films/make_cg.py` cuts them. They contain no generated picture and no voice; their lists say `"ai": false`.

## Commands

```bash
source env.sh                                                   # paths, see the head of each tool; bootstrap.sh writes this file
python3 films/make.py && python3 films/make_ads.py              # edit lists (also make_cards.py, make_cg.py, make_pixel.py)
python3 film/film.py films/save.json 60 zh 16x9 out --root=gen --still=3,30,51     # look at single moments first
python3 film/film.py films/save.json 60 zh 16x9 out --root=gen                     # one export
python3 film/film.py films/save.json 60 zh,en 16x9 out --root=gen                  # both languages in one pass: they share decoding, grading and grain
python3 film/export.py films/exports.json out --root=gen --jobs=2                  # all exports that are missing or outdated, each one checked
python3 film/ending.py films/exports.json out --root=gen --was=<revision> --from=<finished films>   # only new closing lines: the last seconds are made and joined to the finished film
blender-python film/stills.py film/stills.json press-16x9 en gen/stills --root=gen     # a double-size picture with the exact card, for posters (Python of Blender)
node ../posters/render.mjs ../posters/key out/posters/key       # a poster series in all languages and ratios
python3 ../media/index.py out <page folder> --release=<URL>     # web versions, covers, thumbnails, music, manifest
python3 ../media/subtitles.py films ../media/subtitles          # subtitle files of all films
python3 ../media/publish.py out <page folder> --root=gen --tag=<tag> --every=60   # finished films into the GitHub release, one by one
python3 ../media/pack.py out --tag=<tag> --kinds=jpg,png        # picture archives into the release
python3 ../media/release.py --tag=<tag> --publish               # its description from the manifest, then publication
```

## Folders

| Folder | Content |
|---|---|
| `ai/` | `gravitex.py` (image, video, speech, copy, review), `batch.py` (jobs from a JSON file, finished files are kept), `autodl.py` (MiniMax H3), `prompts/` (every prompt that was used) |
| `audio/` | `engine.py` (sampled piano and strings, 8-bit voices, room, limiter), `score.py` (all music as code), `sounds.py` (the sound pack: keys, card, games; masters, preview, table, and what the landing page needs), `voices.json` + `cut.py` (cut list of the narration), `lines.py` (finds spoken lines), `sing.py` (pitch of a sung line), `dialogue.py` (levels and room tone of scenes with their own sound) |
| `blender/` | `product.py` (the exact model: keys, lights, display, exploded view), `studio.py` (light, surfaces), `shot.py`, `shots.json`, `still.py` and `product_stills.py` (single product pictures), `cgfilm.py` + `cgfilms.py` (product films), `cardfilm.py` + `cardfilm.json` (life cards), `askshot.py` (close view of the display at night) |
| `film/` | `film.py` (edit), `export.py` (queue with checks), `ending.py` (new closing for finished films), `type.py` (type layer, HyperFrames), `typecheck.py` (line breaks and overlaps of all exports), `stills.py`, `retime.py`, `cardshot.py`, `comp.py`, `view.py` (view transform), `align.py`, `pose.py`, `cards.json`, `cameras/`, `bin/hyperframes` (front end that captures only the pictures of the type layer that change: same page, same browser, a quarter of the time or less; use it by putting `film/bin` first in `PATH`) |
| `films/` | `parts.py` (building blocks), `make.py`, `make_ads.py`, `make_cards.py`, `make_cg.py` and `make_pixel.py` write the edit lists (`save.json`, `first.json`, ...), `exports.json` (which cuts, languages and ratios exist) |
| `pixel/` | `pixelate.py` (drawing to true pixel grid), `scene.py` (animated pixel scenes), `memories.py` (small movements for the scenes of the life cards) |
| `ui/` | `screens.js` (pages of firmware 0.6.2, drawn again), `pages.py` + `render.mjs` (pages as PNG) |
| `art/` | Surfaces of the nine styles, wordmarks |

## Formats

| Ratio | Pixels | Used for |
|---|---|---|
| 16:9 | 1920 x 1080 | X, YouTube, Bilibili, page |
| 9:16 | 1080 x 1920 | Douyin, Channels, TikTok, Reels, Shorts |
| 3:4 | 1080 x 1440 | Xiaohongshu |
| 4:5 | 1080 x 1350 | Instagram and X feed |
| 1:1 | 1080 x 1080 | Feed, square placements |

16:9 and 9:16 are drawn separately. The other ratios are cut from the nearer master around a focus point; type is laid out
again for every ratio (`LAYOUT` in `film/type.py`). In 9:16 all type stays between 260 and 1500 pixels from the top. After a change of
texts or sizes `python3 film/typecheck.py films/exports.json <scratch folder>` loads the type of all exports in a browser and reports what
leaves the picture or touches something else, without rendering a film. "|" and "¦" in the texts set the line breaks (`film/type.py`). The square
export shows its picture as 5:4 above a dark band for the subtitles, because a square leaves no free place beside faces and card.

## Type

Inter for Latin, Noto Sans SC for Chinese, Fusion Pixel 12 px only in whole multiples of 12. Colours: cream `#F0E4CB` or
`#F6F0E4` on dark, ink `#1C1B1F` on cream, wine `#8E2643` for one accent. Save slots and records stand in an ink box with
cream line and a cut upper left corner, as on the case. No drop-in animation, no bounce: lines rise behind an edge within
0.6 s, subtitles fade within 0.22 s, pixel type appears letter by letter.

## Sound

The music is code. The tune of the main film is "Ah ! vous dirai-je, maman" (France, 1761, public domain): in 1988 the girl
sings its first half and forgets the rest; the score completes it at the end. Every film ends with the same four notes
(1 5 9 10 of the key), the moment at which the A key goes down and the five lights fill up. Key sounds are computed
(`film.py`, function `fx`) and are described as such.

Narration: Doubao speech for Chinese, Gemini speech for English; the six English voices of the life cards are Doubao and Gemini, chosen line by line. A voice is directed as a person in a situation, never as
"a narrator in a studio"; five castings were compared blind in several orders before one was chosen.

## Labels

Every film shows "AI 生成" or "AI-generated" from the first picture on for at least two seconds. The characters themselves,
not only the type size, are at least 5 % of the shorter side high (measured: 56 and 57 of 1080 pixels). The closing names the product and its address and says what is rendered and what is
generated. The exported file carries one record of
its origin in the metadata. Platform declarations are made by the person who publishes.

## Requirements

Python 3.12 with NumPy, Pillow and OpenCV; Node.js 22; ffmpeg 6; Blender 5.2; HyperFrames 0.10; fonts from
`@fontsource-variable`. Keys are read from `~/.config/anet/` and never written to a file of the repository. The environment
variables of the tools are listed at the head of each file.
