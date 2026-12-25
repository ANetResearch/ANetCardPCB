---
name: launch-studio
description: Makes and changes launch films, ad cuts, product renders, posters, pixel scenes, music, subtitles and copy of ANet Card with the tools in launch/studio (Blender, image and video models, HyperFrames, ffmpeg) on a headless Linux machine. Use for a new campaign film or picture, for a changed subtitle, label, language or ratio, for a product still or turntable, for a poster, and when an export or a poster fails its check. Not for the board, the enclosure or the project site.
---

# Launch studio

All commands are entered in `launch/studio` unless they say otherwise.

## Read first

1. `../brief/facts.md`: what may be said. Binding for every word and every picture. Its last section lists what never goes into this public repository.
2. `../brief/direction.md`: idea, storyboards, look, notices.
3. `../SCHEMA.md`: file formats and ids.
4. `README.md` in `launch/studio`: the tools.

## The one rule

People, rooms and light may come from a model. **The product never does.** Wherever the front of the card is visible, it is rendered from the design
data of this repository and laid over the picture. If a picture cannot be made this way, choose another picture.

## Set up

```bash
bash bootstrap.sh ~/launch-studio     # once: about 2.2 GB, no root rights
source env.sh                         # in every new shell
bash bootstrap.sh --check             # what is there, what is missing; changes nothing
```

`$LAUNCH_ROOT` holds generated material, `$LAUNCH_OUT` finished files, `$LAUNCH_ASSETS` the card. Large files and everything a test writes stay outside the repository.

**The shell of an agent keeps neither variables nor functions between two calls.** Begin every call with `cd <repository>/launch/studio && source env.sh`, and a call that renders also with
the line that defines `R` and `shot` (below).

**Before any change** see whether somebody is exporting: `python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --dry` lists the exports that are
missing or outdated. A changed letter in `film/film.py`, `film/type.py` or an edit list makes finished exports outdated, and hours of rendering are lost. Agree on it first.

## Choose the way

| Task | Way | Details |
|---|---|---|
| Change a word, a time or a shot of a film | `films/make*.py`, run it, stills, `typecheck.py`, export of this film only | [edit-list.md](references/edit-list.md), [type.md](references/type.md) |
| New scene with people and the card | The steps below | [camera-and-layers.md](references/camera-and-layers.md), [prompts.md](references/prompts.md) |
| Product picture without people | `blender/still.py`, `blender/product_stills.json`, `blender/cgfilms.py` | [camera-and-layers.md](references/camera-and-layers.md) |
| Poster, cover, booklet | `../posters/` | [posters.md](references/posters.md) |
| Music, voice, key sound | `audio/` | [sound.md](references/sound.md) |
| Text for a platform | `../copy/`, then `python3 ../copy/build.py` | `../SCHEMA.md` |

Read [mistakes.md](references/mistakes.md) before the first render of a session.

## A new scene, step by step

The example is called `kettle-16x9`. 16:9 and 9:16 are composed separately; the other ratios are cut from them.

```bash
R=$LAUNCH_ROOT; shot() { blender -b --factory-startup --python-exit-code 1 -P blender/shot.py -- --assets "$LAUNCH_ASSETS" --shots blender/shots.json --out "$R/lay" --only "$1" "${@:2}"; }

shot kettle-16x9 --mode test                              # 1 camera: add it to "shots" in blender/shots.json, look at it small, correct it
shot kettle-16x9 --mode ref                               #   the layout render for the model
python3 ai/batch.py ai/prompts/kettle.json "$R/plates"    # 2 scene: a job "image" with the layout render as first reference
python3 film/align.py "$R/lay/kettle-16x9-ref.png" "$R/plates/kettle-16x9.png" "$R/lay/kettle-16x9.json" "$R/lay/kettle-16x9-align.json"     # 3 fit
shot kettle-16x9 --mode layers --spp 128                  # 4 card in scene-linear layers
python3 ai/batch.py ai/prompts/kettle-video.json "$R/plates"                                         # 5 movement, locked camera
blender-python film/cardshot.py film/cards.json kettle-16x9 "$R/cards" --root="$R" --still=2.5       # 6 exact card: first one moment
blender-python film/cardshot.py film/cards.json kettle-16x9 "$R/cards" --root="$R" --lang=en         #   then the clip, once for each language
python3 films/make.py                                                                                # 7 cut
python3 film/film.py films/save.json 60 en 16x9 "$LAUNCH_OUT" --root="$R" --still=3,30,51
python3 film/typecheck.py films/exports.json "$LAUNCH_OUT/typecheck" --only=save
python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$R" --only=save --jobs=2             # 8 all languages and ratios, each file checked
```

Only the closing lines have changed (another address, another notice)? `film/ending.py` takes the finished films, makes their last seconds again and joins them without encoding the
rest; `--was` names the revision whose lists the films were made with. It compares the pictures before the new line with the old film, decodes the whole file and writes the same key as
`export.py`, so that `media/publish.py` can move the film to the release.

Look at the result of every step before the next one: whole picture first, then the card, the hands and the type at full size. A fault that is accepted in step 2 costs all
steps after it. Render many frames only after single frames are right.

## Quality bar

- **Size.** Beside a cassette (100 × 64 mm) the card (89 × 58 mm) looks a little smaller. An adult thumb covers one red key.
- **Truth.** The display shows a page that the firmware has. The hand does what the page needs. Nothing works in the picture that `facts.md` does not list as working.
- **Pictures.** Natural light, five fingers, ordinary clothes, no text, no brands, no known person. Children only in ordinary family situations.
- **Type.** One thought at a time, read calmly in the time it is shown. Lines rise or fade, nothing bounces. Chinese and English are each written on their own.
- **Label.** "AI 生成" or "AI-generated" from the first picture on, at least two seconds, characters at least 5 % of the shorter side, never over a face or the product.
- **Sound.** Voices in front, −14 LUFS, −1 dBTP. The film also works without sound.
- **Words.** Formal and plain. No superlatives, no exclamation marks, no emoji, no name that makes the card a gaming product.
- **Last look.** Once in full with sound, once on a phone, once as the person who would see it in a feed.

## Before publishing

```bash
python3 ../copy/build.py && python3 ../plan/check.py                                  # texts, ids, notices, calendar
python3 film/typecheck.py films/exports.json "$LAUNCH_OUT/typecheck"                  # must end: 0 leave the picture, 0 touch
python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --dry   # must say: 0 exports
python3 ../media/subtitles.py films ../media/subtitles
```

`../media/publish.py`, `pack.py`, `press.py`, `index.py` and `release.py` bring files to the page and the GitHub release; `docs/topics/launch.rst` describes them. **Publication, posts and
releases require the approval of the owner each time.** The declaration of AI content on a platform is made by the person who posts.

- Publish pictures only from the page or the release, never from `$LAUNCH_OUT/posters`: the record of generated content is written by the tools in `../media/` ([posters.md](references/posters.md)).
- Paid placements use only the `assets` of a text with `paid: true`. `../plan/unpaid.json` lists what is excluded; an id that begins with `ad-` is a scene film, not a permission.

## Working rules

- Only the clients in `ai/` and the release tools in `../media/` use the network. Pictures and voices of real persons are never sent to a model service.
- Keys of the model services are read from `~/.config/anet/` by the scripts. They are never printed, copied or written to a file.
- A file `<provider>.hold` beside the ledger means that a provider has flagged the account. It stops every request to that provider. Only a person who has looked at the account removes it;
  neither another ledger nor another client is used to get around it. Finish what can be finished without that provider and report the rest.
- A review by a model is a list of claims. Check each one in the picture before changing anything.
- End only processes you started yourself, by number. Never by name or pattern.
- `launch-director` (design, copy, judgement) and `launch-operator` (mechanical steps) in `.claude/agents/` can take over parts of the work.
- Say in the report what is not good yet.
