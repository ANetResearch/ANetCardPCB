# Edit lists: `films/<film>.json`

A film is one JSON file with a picture track, sounds, type and levels for every cut. `film/film.py` reads it, `film/export.py` makes all exports of `films/exports.json`.
The files are written by `films/make.py` (save, first, slow, night), `make_ads.py` (scene films), `make_cards.py`, `make_cg.py` (keys, inside, colors) and `make_pixel.py`; `parts.py` holds their
building blocks. **Change words, times and shots there, never in the JSON file:** the next run of the writer overwrites it.

All times are seconds of the film. 24 pictures a second. Paths are relative to `--root` (`$LAUNCH_ROOT`).

```json
{"name": "save", "title": {"zh": "存档 · ANet Card", "en": "Save · ANet Card"},
 "cuts": {"60": {"seconds": 60, "duck": 5.5,
   "video": [
     {"src": "plates/v1988-{r}.mp4", "at": 0, "in": 0, "focus": {"1x1": [0.515, 0.5], "3x4": [0.5, 0.62]}, "zoom": {"9x16": 1.14}, "push": [1, 1.025]},
     {"src": "cards/press-{r}-{lang}.mp4", "at": 33.3333, "in": {"16x9": 0.517, "9x16": 2.417}, "fade": 0.8}],
   "sound": [
     {"file": "music/save60.wav", "bus": "music", "at": 0, "gain": 1.5},
     {"file": "voice/en/save-1.wav", "bus": "voice", "at": 4.95, "level": -19.5, "lang": "en"},
     {"fx": "snap", "at": 35.0, "gain": -5}],
   "type": [
     {"k": "ai", "at": 0, "to": 3.4},
     {"k": "sub", "at": 5.65, "to": 9.95, "zh": "六岁那年，|爸爸按下录音键，存下我唱的歌。"}]}}}
```

## Film and cut

| Key | Meaning, default |
|---|---|
| `name`, `title` | Part of the id; title in the file metadata, per language |
| `ai` | `false`: no generated picture and no generated voice in the film, so no record on generated content is written. Default `true` |
| `speech` | Only for subtitle files: spoken lines of a film whose words are part of the picture |
| `cuts` | Name of the cut (its length, `ad` at the end for a paid version) and its content |
| `by` | `{"16x9": {…}, "9x16": {…}}` in place of the content, if the pictures of the two masters have different times |
| `seconds` | Length. `export.py` accepts exactly `seconds × 24` pictures |
| `duck` | How far voices lower the music, in dB. 7 |
| `grain` | Strength of the grain. 0.0062 |
| `paper` | Colour out of which the film begins if the first shot has a `fade` |
| `sound_out` | Length of the fade at the end of the sound. 0.35; 0 for a loop |

## Picture

| Key | Meaning, default |
|---|---|
| `src` | Clip or still. `{r}` becomes the drawn ratio (`16x9` or `9x16`), `{ratio}` the ratio of the export, `{lang}` the language |
| `at` | The shot begins here and lasts until the next one begins |
| `in` | First second of the clip, or `{"16x9": …, "9x16": …}`. 0 |
| `fade` | Length of the dissolve at the beginning of the shot, computed in linear light. 0 is a cut |
| `focus` | Point that stays in the picture when it is cropped, 0 to 1, for all ratios or per ratio (`"*"` for the others). Middle |
| `zoom` | Enlargement, one number or per ratio. 1 |
| `push`, `push_at` | Slow movement, `[1, 1.03]`, and its centre |
| `grade` | `gain` and `gamma` (number or three), `contrast` around `pivot` (0.42), `sat`, `lift` |
| `from` | `{"1x1": "9x16"}`: other master than usual. 1:1 comes from 16:9; 3:4 and 4:5 come from 9:16 |
| `full` | `true`: in 1:1 the picture covers the dark band for the subtitles. For closings and product films |
| `lang`, `only` | Only in this language; only in these ratios |

The square export shows its picture as 5:4 (864 pixels high) above a dark band. If a clip is shorter than its shot, its last picture is held; `film.py` prints a note, and
the note is a fault to correct.

## Sound

| Key | Meaning, default |
|---|---|
| `file` or `fx` | A recording, or a computed key sound: `key` (rubber), `up` (release), `snap` (A and B), `tick` (roller), `recorder` (old Record key); `seed` varies it |
| `bus` | `music`, `voice`, `scene` (dialogue that came with a clip), `amb` (room), `fx` |
| `at`, `in`, `out` | Time in the film; part of the file |
| `level` | Loudness of this entry in LUFS, set before `gain`. Narrator −19.5, spoken lines −19, rooms −36 to −44 |
| `gain`, `env` | dB; `env` is a list `[[second of the file, dB], …]` for single quiet words |
| `fade` | `[in, out]`. Voices 0.012 and 0.06, rooms 0.6 and 0.9, music and key sounds none |
| `room`, `size` | Share and size of the room added to a dry voice |
| `pan`, `chain`, `lang` | Position; ffmpeg filters in place of the usual ones for voices; language |

Voices lower the music by `duck` and the room by 3 dB, beginning 0.14 s before the first word. The mix ends at −14 LUFS and −1 dBTP. Sounds are the same for all ratios; if the times
differ, use `by`.

## Change a film

```bash
python3 films/make.py                                                                       # after the change in the writer
python3 film/film.py films/save.json 60 zh 9x16 "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --still=5.8,12,56.8
python3 film/film.py films/save.json 60 zh 9x16 "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --draft     # a third of the size, with sound
python3 film/typecheck.py films/exports.json "$LAUNCH_OUT/typecheck" --only=save --lines
python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --only=save --dry
python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --only=save --jobs=2
python3 ../media/subtitles.py films ../media/subtitles
```

`--no-type` leaves out the type, `--sound-only` makes the mix alone; `zh,en` in place of one language makes both in one pass, with the same result and a third less work. `export.py` also takes `--langs=`,
`--ratios=`, `--cuts=` and `--order=../../plan/calendar.json`, which makes first what the calendar posts first. An export is made again only if its entries, its sources (size and time)
or the code of `film.py` and `type.py` changed; copying sources without their times makes everything outdated (use `cp -p` or `rsync -t`).

## A new film

1. Write the times down first: what is seen, what is heard, what is read, second by second. The music fixes the important moments (`audio/score.py`).
2. Add a writer entry with the blocks of `parts.py` (`plate`, `card`, `closing`, `say`, `voice`, `amb`, `fx`, `sub`, `slot`, `ai`, `end`).
3. Add the film to `films/exports.json`, its title and cover time to `../media/index.py`, and its ids to `../SCHEMA.md`.
4. The closing holds the call, the line that says what the card is, and the notices of `facts.md` for everything the film shows.
