# Small things count.

The film of the overseas page: five people keep one small thing each, in one sentence or three, and the card is where they keep it. One long
version of 48 seconds, one of 15 seconds for advertising; English, French and Spanish; 16:9 and 9:16.

Everything that is decided stands in the lists of this folder. The working files (pictures, sound, masters) are not in the repository.

| Result | Files |
|---|---|
| Masters, 1920 x 1080 and 1080 x 1920, 24 pictures a second, H.264, AAC 256 kbit/s, -14 LUFS, true peak at most -1 dBTP | `master/small-things-<45 or 15>-<en, fr, es>-<16x9, 9x16>.mp4` |
| Web versions of the long film, 720 lines: H.264, at most 7 MB, AAC 128 kbit/s; AV1, 10 bit, AAC 96 kbit/s | `web/small-things-<lang>-<ratio>.mp4`, `web/small-things-<lang>-<ratio>.av1.mp4` |
| Covers without type | `web/cover-16x9.jpg`, `web/cover-9x16.jpg` |
| Captions: the words and the sounds that matter | `web/small-things-<lang>.vtt` |

The long version is called 45 in every file name and lasts 48.0 seconds.

## How it was made

1. **Stills.** The five rooms are the pictures of the page, extended to both formats (`plates.json`). In the landscape picture of the train the world
   outside the window was changed afterwards; only the pane was taken from that picture (`pictures.py glass`).
2. **First frames.** `pictures.py start` lays the exact card, rendered from the design data (`blender/overseas_layers.py`), into every still, with a dark display.
3. **Movement.** An image-to-video model moves the first frames for 10 to 12 seconds with a locked camera (`video.json`), two takes for each picture, four for the train in landscape; the
   take that is used stands in `pictures.json`.
4. **The card over every frame.** The model does not keep the card exact. `pictures.py shot` measures the movement of the drawn card from picture to picture, lays
   the exact one over it in the light of the room, puts the fingers in front of it again, and writes the clips. A colour factor for each room ("tone")
   keeps the case the same cream in warm and in cold light.
5. **Display and lights.** `pages.py` writes a page and six light values for every film frame, as firmware 0.6.2 shows them; `display.mjs` draws the pages.
   On a table and in an open hand a recording runs: recording page, running clock, the first light. In the train and in the last scene somebody holds A: talk
   page, and the lights follow the voice. The last scene ends with the written entry in the language of the film.
6. **Last scene.** A rendering of the card alone (`blender/overseas_end.py`): A goes down, the five lights answer the four notes, A comes up, the entry stands
   on the display. The pages that differ between the languages are rendered as a window of the display and laid in (`pictures.py end`).
7. **Sound.** Voices, rooms, keys and music are separate files, prepared for the same place in the mix: `audio/diary.py` (voices), `audio/rooms.py` (rooms),
   `audio/overseas.py` (music), `audio/laydown.py` (keys, times, sound lists).
8. **Edit.** `edit.json` holds words, times, shots and sound of every version; `type_page.py` draws the type as a page in the design of the landing page;
   `build.py` puts everything together and checks the results.

## What is generated, and by which model

| Part | Made with |
|---|---|
| Stills of the rooms and their extension to 16:9 and 9:16 | `gemini-nano-banana-3`; edges of the landscape pictures of train and workshop, and the night outside the train window: `gpt-image-2.6-sunburst` |
| Movement of the five rooms | `happywan` |
| Voices | see below |
| Kitchen, train, workshop, rain and café (room sound) | `doubao-seed-audio-1-5-261128`; a second murmur of voices in the café and the air of the last scene are computed |
| Card, display, last scene | not generated: rendering of the design data, pages drawn after the firmware |
| Music, key sounds | not generated: written as code; instruments are recorded notes |
| Texts | written for this film, with the help of a language model |

All persons are fictional. No voice is the voice of a real person or an imitation of one.

| Voice | English | French | Spanish |
|---|---|---|---|
| Baker | man of about 75, United States | man of about 75, southern France | man of about 72, Mexico |
| Woman in the train | woman of about 30, `gemini-3.8-flash-tts`, voice Despina | woman of about 32, France | woman of about 32, Colombia |
| Man with the bicycle | man of about 60, `gemini-3.8-flash-tts`, voice Algieba | man of about 62, France | man of about 58, southern Spain |
| Man with the dog | man of about 50, `gemini-3.8-flash-tts`, voice Iapetus | man of about 50, France | man of about 50, northern Spain |
| Friend in the café | woman of about 78, United States | woman of about 69, France | woman of about 71, Colombia |

Voices without a model name: `doubao-seed-audio-1-5-261128`, made from a description of age, colour and origin, not from a recording. The ages are those of the descriptions.
`takes.json` lists every take that is used and where it is cut.

Every film and picture carries the record of its origin inside the file (`AIGC`; in the covers also the IPTC digital source type). The two notices for the
picture itself ("AI-generated scenes and voices" at the beginning, "AI-generated" during the scenes) are an option for platforms that ask for them.

## Build it again

Needed: Python 3 with NumPy and OpenCV, FFmpeg with libx264 and libsvtav1, Node.js with Playwright, a Chrome headless shell, GSAP, Blender 5.2, the instrument samples
(`studio/bootstrap.sh` fetches what is free). The scripts read these variables:

| Variable | Meaning |
|---|---|
| `LAUNCH_ROOT` | folder of the generated material; the folder of this film lies beside it, unless `OVERSEAS` names another one |
| `OVERSEAS`, `OVERSEAS_WORK`, `OVERSEAS_OUT`, `OVERSEAS_SOUND` | folder of the film; its working files, clips (`pictures/`) and sound (`sound/`), when they lie elsewhere |
| `CHROME`, `LAUNCH_NODE`, `LAUNCH_GSAP` | headless shell, folder with `node_modules`, `gsap.min.js` |
| `VSCO_DIR`, `SCORE_CACHE` | instrument samples, cache of the notes |
| `GRAVITEX_LEDGER` | log of the model calls (`ai/batch.py`) |

**Only the edit** (words, times, look of the type, a changed sound or clip): change the list, then

    python3 build.py                                   every version that is out of date, covers, captions, checks
    python3 build.py --only=closing,check              only the last words are new: finished films keep their pictures before them
    python3 build.py --still=1.5,12,45 --lang=fr       single moments at full size
    python3 build.py --only=sheets                     contact sheets of the finished files
    python3 build.py --labels --cut=15                 masters with the two notices in the picture (names end in -labels)

`build.py` ends with a check of every file: size, length, codec, colour, loudness, peak, cuts, record of origin, weight; the type stays inside the margins and clear
of faces and card.

**Everything**, in this order (`P` is the Python of Blender with OpenCV on its path, `W` the working folder, `SND` the sound folder):

    python3 ../../ai/batch.py plates.json $W/plates ; $P pictures.py glass train-16x9
    $P pictures.py start bread-16x9 ...                              first frames
    python3 ../../ai/batch.py video.json $W/video
    python3 ../../audio/diary.py takes.json $SND/takes $SND                   voices
    python3 ../../audio/rooms.py $SND --takes=$SND/takes/rooms --voices=$SND/takes/murmur
    python3 ../../audio/overseas.py $SND ; python3 ../../audio/laydown.py $SND        music; keys, times and sound lists for edit.json
    python3 pages.py ; node display.mjs $W/ui/jobs-rooms.json $W/ui 2 ; node display.mjs $W/ui/jobs-end.json $W/ui 4
    $P pictures.py shot bread-16x9 bread-9x16 train-16x9 ...         clips of the rooms
    blender -b --factory-startup -P ../../blender/overseas_end.py -- --assets <folder> --ui $W/ui --out <folder> --ratio 16x9 --cut end --lang en      (then --pack)
    $P pictures.py end 16x9 9x16
    python3 build.py

Models give another result every time. A new take needs a look at its first frame, its movement and its hands before it is used, and other places for the type
("free" in `edit.json`: card and heads, which no word may touch).

A change of times touches four places: `CUTS` in `audio/overseas.py`, `KEYS` in `audio/laydown.py`, `rooms` in `pictures.json` and `END` in `pages.py`; `laydown.py` prints
and writes the resulting table (`timeline.json`).

## Files

| File | Content |
|---|---|
| `edit.json` | words, times, shots, sound, closing, captions of all versions |
| `plates.json`, `video.json` | prompts of the stills and of the movement |
| `pictures.json`, `pictures.py` | frames, takes, times and colours of the rooms; the exact card over every frame |
| `layers.json` | the card in the five positions, for `blender/overseas_layers.py` |
| `takes.json` | the takes of the voices, their pieces and pauses |
| `pages.py`, `display.mjs` | what the display and the lights show |
| `type_page.py`, `boxes.cjs` | the type, and where it stands |
| `build.py` | the film |

## Licences

Film, pictures, music and texts: CC BY-SA 4.0, credit "ANet Card / ANetResearch". Programs: Apache-2.0. Logo, wordmark and the smiley mark are not licensed.
The record of origin inside the files is passed on with them.

| Third-party material | Licence |
|---|---|
| Recorded notes of piano, strings and glockenspiel from VSCO 2 Community Edition, Versilian Studios | CC0 1.0 |
| Inter (type, prints of the case, display) | OFL 1.1 |
| Fusion Pixel Font 12 px, TakWolf (slot labels) | OFL 1.1 |
| Lucide icons (display) | ISC, MIT |
| Light of the renderings, from Poly Haven | CC0 1.0 |

Generated material is not protected by copyright in some countries; there the licence covers what remains: edit, type, music, rendered product. The full list is in
[`LICENSES.md`](../../../LICENSES.md).
