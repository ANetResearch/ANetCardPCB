# Mistakes made once

Each of these happened during the campaign or was found in its review. Add only what really happened.

## Product

- **The card was too large.** Image models draw a pocket device as big as a tablet. Stand-ins of known size in the layout render cure it, words alone do not.
- **Light from the wrong side.** The sets of `shot.py` have their window at the left (`table-day`, `hand`) or behind at the left (`table-back`). Put the window of the scene there, in the
  layout and in the prompt.
- **Old prints.** Surfaces are made from the drawings in `enclosure/E4/web`. `bash bootstrap.sh --check` names the drawings that have changed since the textures were made.
  Then delete `assets/art` and run the part `product` again.
- **A plain black board.** The drawing of the board is laid on it by `pcb_material` in `cgfilm.py` and `product_stills.py`. A new script has to import that function; `product.py` alone leaves
  the board without its drawing.
- **A display page that does not exist.** Every page comes from `ui/screens.js`. "Request" pages rest on Deny; the picture has to show the choice before A is pressed.

## Type

- **Type size is not the height of a character.** 54 pixels of type give 49 pixels of character. On a picture 1080 pixels wide or high the label needs 60.
- **Type under the buttons of the apps.** In 9:16 it stays between 260 and 1500 pixels from the top of 1920.
- **A Chinese name split at the end of a line.** Set `¦`, and read all lines with `typecheck.py --lines`.
- **A loop with an entrance.** The closing of a loop needs `"static": true`, otherwise the words vanish and rise again at every turn.
- **Two languages, one time.** English lines are longer. Give them their own `at` and `to` instead of making them smaller.

## Picture and colour

- **Wrong colours in the browser.** A pipe of JPEG pictures into ffmpeg gives files tagged BT.601. Convert to BT.709 explicitly, as `film/film.py` does, and check the tags with `ffprobe`, as
  `film/export.py` does.
- **Blender's own H.264 writer** comes out one or two code values darker than its PNG files. It is accepted for clips that are graded afterwards, not for a comparison.
- **Stutter.** Some video models deliver 30 pictures a second. Dropping every fifth is visible in every slow movement. Use `film/retime.py`.
- **Closed eyes before the question.** In the first cut of the night film the woman fell asleep two seconds before the request was answered. Look at the last picture of every shot, not only at the first.
- **A clock that runs backwards.** Two shots of the same display were rendered with their own countdown and their own wording. Write the display down once for the whole film (`film/cards.json`, `blender/askshot.py`) and let it go on through the cuts.
- **A slow first second.** In a feed the first second decides: no fade from black, no empty room. `later()` in `films/make_cg.py` and `in` in `films/make_ads.py` begin a film later than its clip.
- **A clip that ends too early.** Its last picture is held, and a breathing person turns to stone. `film.py` prints a note; ask for a longer clip.
- **Soft posters.** Clips of 1080 pixels and pictures of 2048 are not enough for a sheet of 2160 × 2880. Use `film/stills.py`.

## Rendering

- **Finished exports made worthless.** A change in `film.py`, `type.py` or an edit list, or a copy of the sources without their times, makes the queue render everything again. Look with `--dry` first, and change nothing while
  somebody is exporting.
- **A failed script that looked finished.** Blender reports success even when its script ends with an error, and the next step works with old files. `--python-exit-code 1` before `-P` lets it fail; after `-P` it has no effect.
- **The packages of the system in the Python of Blender.** `PYTHONPATH` with packages for another version breaks this Python when it is started alone. Blender itself ignores the variable. Use `blender-python` from the bootstrap
  folder, which sets its own.
- **A full disk.** Masters are large. `media/publish.py` moves each one to the release and deletes it after the check sum has been confirmed; the pictures of the type layer are deleted by `export.py`.
- **Waiting for a render that was wrong from the start.** One small picture, then three moments, then the whole film.

## Words and rules

- **Brand names in prompts** bring logos into the picture, also when they are excluded.
- **A paid version with third-party marks.** Films for paid placements have `ad` after the seconds and are cut without them, posters have `-ad` after the name. An id that begins with `ad-` is only a scene film; `../plan/unpaid.json`
  lists what may not be used in ads.
- **A picture without its record.** Posters taken straight from the render folder, and covers cut from a film, had no record of generated content. It is written by the tools in `../media/`; publish only what has passed them.
- **A post without its declaration.** The label in the picture does not replace the declaration of the platform, and the other way round.
- **Trust in a reviewer.** Models praise and invent. Their list is a place to look, not a result.
- **A claim that sounded harmless.** "Everything stays on the card", "it remembers", "tap to connect": all three are wrong. Compare every sentence with `facts.md`.
