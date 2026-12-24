# Camera, layers, exact card

Everything in the scene is measured in centimetres (1 Blender unit = 10 mm). The card is 8.92 × 5.76 × 1.1 cm. The origin lies on the table below the card; `y` runs away from
the camera. Points of the card itself are given in millimetres of the board frame: `x` to the right, `y` up, `z` out of the display; the case runs from −1.8 to 87.4 in `x`
and from −1.8 to 55.8 in `y`.

`blender` and `blender-python` are the programs in the folder made by `bootstrap.sh`. `blender-python` is the Python of Blender with OpenCV; the Python of the system cannot replace it,
because the view transform and the EXR files are read with the libraries of Blender.

## A camera: `blender/shots.json`

```json
{"shots": {
  "kettle-16x9": {"set": "table-back", "pose": "lean", "lean": 24, "yaw": -12, "az": 4, "el": 13, "lens": 37, "fstop": 11,
    "fill": 0.175, "shift": [-0.045, -0.17], "ratio": "16x9", "deep": 62, "screen": "rec-zh.png", "press": ["A"],
    "support": {"kind": "recorder", "x": 7.5},
    "things": [{"kind": "cassette", "pose": "lean", "at": [11.4, 0]}, {"kind": "glass", "at": [-19, 17]}, {"kind": "person", "at": [-16, 62]}]}}}
```

`blender/shots.json` and `film/cards.json` keep their entries under `shots`; add the new entry there, beside the existing ones. `film/stills.json` and `blender/product_stills.json` have no such level: there the names
are at the top.

| Key | Meaning |
|---|---|
| `set` | Light: `table-back` (window behind, long shadows; the usual one), `table-day`, `table-dusk`, `table-night`, `hand` (held, room behind), `end`, `day`, `cream`, `dusk`, `night`, `void` |
| `pose` | `lean` against the support by `lean` degrees, `lie`, `back` (rear side), `free` (held) |
| `yaw` | Turn of the card about the vertical |
| `az`, `el`, `lens` | Camera: from the side, from above, focal length in mm |
| `fill`, `shift` | Share of the width taken by the card; its place in the picture, in picture widths |
| `aim`, `focus`, `fstop` | Point of the card in the middle and in focus (mm); aperture |
| `support` | What the card leans on: `recorder` (25.5 × 15 × 6), `jar`, `books`, `box` |
| `things` | Stand-ins of life size: `cassette`, `glass`, `plate`, `person`, `sleeper`, `box`, `cylinder`, each with `at` and, where useful, `size`, `yaw`, `z` |
| `deep` | Where the table ends behind the card. A person needs about 60 |
| `press` | Keys that will be pressed; each is rendered at four depths |
| `scheme`, `symbol` | One of the nine surfaces; cross, smile, slash or frame on the rear |
| `camera` | File written by `pose.py`, used in place of `az` to `shift` |

**Always place something of known size beside the card**, a cassette or a hand. Without it every image model enlarges the device.

## Renders: `blender/shot.py`

| `--mode` | Result |
|---|---|
| `test` | `<name>-test.png`, about 480 pixels, for the framing |
| `ref` | `<name>-ref.png` and `<name>.json`, the layout for the image model |
| `layers` | `<name>-base.exr`, `-led`, `-scr`, `-shade`, `-press-<KEY>-<1…4>`, and `<name>.json` with the crop |

`--scale 2` gives layers for double-size stills. `--layers base,press` renders only these. Lights, pages and key travel are added later, so one render serves every language and every length.
Eight older processor cores need three to four minutes for a still of 1280 × 720 with 24 samples; with a graphics card, `--gpu 0` chooses it. Plan full renders accordingly.

## Fit

```bash
L=$LAUNCH_ROOT/lay P=$LAUNCH_ROOT/plates
python3 film/align.py "$L/kettle-16x9-ref.png" "$P/kettle-16x9.png" "$L/kettle-16x9.json" "$L/kettle-16x9-align.json"
```

It prints the points that agree, the mean offset, the scale and the remaining error. The scenes of the campaign have 10 to 20 of 30 points, a scale between 0.98 and 1.01 and a remaining error of about one pixel or less.
One to four points, or a scale far from 1, mean that the model has moved or redrawn the device. In that case:

1. Generate again, or shorten the prompt. The sentence "keep it exactly as it is, the same place, size, perspective" belongs at the beginning.
2. If the scene is worth keeping, solve the camera from the picture. Read at least four points of the card in the picture and write them down:

   ```bash
   shot front-16x9 --mode ref                       # once: the frontal render with which the picture is compared; `shot` is defined in SKILL.md
   echo '{"LIT_TL": [812, 430], "LIT_TR": [1034, 441], "A": [1101, 640], "UP": [702, 566], "SELECT": [858, 705]}' > "$L/points.json"
   python3 film/pose.py "$P/kettle-16x9.png" "$L/points.json" film/cameras/kettle.json --ref="$L/front-16x9-ref.png" --refjson="$L/front-16x9.json" --check="$L/check.jpg"
   ```

   `"camera": "../film/cameras/kettle.json"` in `shots.json` then renders the card with this camera. Look at `check.jpg`: the green crosses must lie on the keys.
3. If the device was drawn with wrong proportions, measure place and size and set a straight camera:
   `python3 film/pose.py --place film/cameras/kettle.json <width> <height> <u> <v> <pixels per mm> <focal> <el> <az> <roll>`.

**Card in a hand.** Lay the exact card over the picture, send the montage back with the `repair` text of [prompts.md](prompts.md), and lay the exact card over the result once more with `"hands": true`:

```bash
blender-python film/comp.py "$L/kettle-16x9" "$P/kettle-16x9.png" "$L/kettle-16x9-align.json" "$LAUNCH_ASSETS/ui/rec-en.png" "$L/kettle-montage.png" --size=2048
```

## The exact card in the clip: `film/cards.json`

```json
{"shots": {
  "kettle-16x9": {"layers": "lay/kettle-16x9", "scene": "plates/m-kettle-16x9.mp4", "align": "lay/kettle-16x9-align.json", "size": [1920, 1080], "seconds": 10,
    "ui": [[0, "ui/{lang}/ask/0-290.png"], [4.6, "ui/{lang}/ask/1-286.png"], [6.8, "ui/{lang}/ask/sent.png"]],
    "bright": [[0, 0], [0.6, 0], [0.9, 1.5]], "leds": [[0.3, 0], [0.6, 1]],
    "press": {"RIGHT": [[4.45, 0], [4.55, 1], [4.7, 1], [4.8, 0]]}, "spill": 0.4}}}
```

| Key | Meaning |
|---|---|
| `ui` | Pages of the display with the time at which each appears, or `{"folder": "ui/{lang}/rec", "fps": 6, "first": 10, "start": 2.4}` for a running counter |
| `bright`, `leds` | Strength of the display (1.6 is on) and of the six lights: one number for all or six, eased between the times |
| `press` | Travel of a key, 0 to 1. Its layers have to exist (`press` in `shots.json`) |
| `from` | First second of the clip |
| `hands` | `true`: fingers are in front. They are cut out of every picture, and the card follows small movements of the hand (`follow`) |
| `thumb` | `{"key": "A", "move": [-2, 5], "near": 70, "far": 230}`: in a still the finger moves with the key |
| `shade`, `spill` | Strength of the shadow on the table and of the light that the LEDs throw on it |
| `clean` | `true` unless hands are in front: removes a bright rim of the painted card |

`--still=2.5` writes one moment as PNG. Look at it at full size: outline, cut corner, lettering, the edge of the display, the contact with table or fingers. For posters the same card is written at double size, 3840 × 2160
or 2160 × 3840:

```bash
blender-python film/stills.py film/stills.json press-16x9 en "$LAUNCH_ROOT/stills" --root="$LAUNCH_ROOT"
```

`python3 ui/pages.py "$LAUNCH_ROOT/ui/jobs.json"` lists the pages of the display, `node ui/render.mjs "$LAUNCH_ROOT/ui/jobs.json" "$LAUNCH_ROOT/ui" 4` draws them. `ui/screens.js` contains the pages of firmware 0.6.2; a page that the firmware does not have may not be invented.

## Pictures without people

```bash
render() { blender -b --factory-startup --python-exit-code 1 -P "blender/$1" -- "${@:2}"; }          # the exit code stands before -P, otherwise a failed script looks finished
F=$LAUNCH_ROOT/cg/frames/keys-16x9

render still.py --assets "$LAUNCH_ASSETS" --out "$LAUNCH_OUT/card.png" --set table-day --pose stand --yaw -14 --az 6 --el 9 --lens 60 --fill .5 \
    --screen "$LAUNCH_ASSETS/ui/rec-en.png" --ratio 16x9 --size 720 --spp 24                          # one picture from the command line
render product_stills.py --assets "$LAUNCH_ASSETS" --shots blender/product_stills.json --only key-3x2 --out "$LAUNCH_ROOT/cg/stills" --scale .25 --spp 32
render cgfilm.py --assets "$LAUNCH_ASSETS" --film keys --ratio 16x9 --out "$F-test" --frames 12,96,140 --size 480 --spp 16      # moments first
render cgfilm.py --assets "$LAUNCH_ASSETS" --film keys --ratio 16x9 --out "$F"                        # all pictures, then the clip
render cgfilm.py --encode "$F" --video "$LAUNCH_ROOT/cg/keys-16x9.mp4"
```

`still.py` has the sets `table-day`, `table-dusk`, `day`, `night` and `void`. The films in `blender/cgfilms.py` are data: cards, lights, camera, key travel, lights of the card, exploded view, each a value or a track over time. Times come from
the beat of the music. `blender/closing.py` renders the closing shot of all films, `blender/colour_stills.py` the four colourways of the page for readers overseas.

In a script the card is one object:

```python
import product
card = product.build(assets, scheme='warm', symbol='cross')
card.screen('ui/request.png'); card.lights(1.0); card.glow(6.0); card.explode(0.4); card.press('A', 0.6)
```
