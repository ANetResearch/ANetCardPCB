# Sounds of ANet Card

The sounds that answer a hand: the keys of the card, the four notes at the end of the films, the card when it listens and writes, a request and its answer, and the four games.
80 sounds in 161 files. [`preview.mp3`](preview.mp3) plays all of them in the order of the table (2 min 22 s). On the campaign page each can be heard and taken; the
landing page <https://card.agentnetwork.org.cn/> uses them.

- **Files**: [`masters/`](masters/), FLAC, 48 kHz, 24 bit. Trimmed to the sample: 1 ms of silence, then the sound; the end is faded; no true peak above -1 dBTP.
- **Dry**: one channel and no room, so that a sound can stand in any place. `closing`, `mark`, `save` and `lamps` keep the room they have in the films and are stereo. In the
  preview everything stands in the small wooden room of the landing page.
- **Levels**: played at the same setting, the sounds belong together. "Level" is the distance from the A key in dB, as an ear takes a short sound: K-weighted loudness of the
  loudest 150 ms, the mean of the whole sound and of what a small loudspeaker (300 Hz to 8 kHz) leaves of it.
- **Variants**: `name-1`, `name-2` ... of a key or a step are the same sound thrown again; take a different one each time. In `count`, `take`, `near`, `ping`, `note` and
  `hundred` the numbers climb the scale C D E G A.

## The idea

The mark at the end of every film has four notes: C, G, D, E, the degrees 1, 5, 9 and 10. The pack shares them out. When the card begins to listen, it plays the first two, when it
has heard everything, the third, and with the written page comes the fourth. A request asks with three and stops; Allow gives the last one, Deny goes home to the first, Later
leaves it open. A round of a game that is over plays them backwards. Every pitch belongs to one scale of five notes, therefore any two sounds may meet.

## Table

Source: **film**, made again from the source of the films with their numbers and seeds, not cut out of a mix; `a-up`, `cross-down` and `cross-up` have a little more above 300 Hz
than there, so that a telephone plays them, too. **set**, new for this pack with the instruments of the films. **take**, a moment of a recording that a generative audio model
made for the film "Save".

### Films

| Name | Files | Length | Level | Source | For |
|---|---|---|---|---|---|
| `closing` | 1 | 4.39 s | +9.5 | film | The end of every film: the A key, then four notes |
| `mark` | 1 | 4.31 s | +9 | film | The four notes alone, the mark of ANet Card |
| `save` | 1 | 2.58 s | +6.5 | film | Saved: the television of 1995 in the film “Save” |
| `lamps` | 1 | 1.70 s | +6 | film | The lamps of the card fill, one after the other: the last A of the film “Press A to Continue” |
| `recorder` | 1 | 0.19 s | +2 | film | The Record key of 1988, at the beginning of the film “Save” |

### Keys

| Name | Files | Length | Level | Source | For |
|---|---|---|---|---|---|
| `a-down` | 4 | 77 ms to 78 ms | 0 | film | A or B goes down |
| `a-up` | 4 | 61 ms | -7 | film | A or B comes up |
| `cross-down` | 4 | 0.10 s | -1 | film | An arm of the cross key goes down |
| `cross-up` | 4 | 60 ms to 61 ms | -8 | film | The cross key comes up |
| `small-down` | 3 | 72 ms | -3 | set | START or SELECT goes down |
| `small-up` | 3 | 47 ms to 48 ms | -9.5 | set | START or SELECT comes up |
| `page-down` | 3 | 0.12 s | 0 | set | A wide key of the page goes down |
| `page-up` | 3 | 65 ms to 67 ms | -7 | set | A wide key of the page comes up |
| `switch-on` | 1 | 0.12 s | +2 | set | The power switch slides to ON |
| `switch-off` | 1 | 0.14 s | +1 | set | The power switch slides to OFF |
| `wheel` | 5 | 29 ms | -7 | film | One step of the volume roller |

### Card

| Name | Files | Length | Level | Source | For |
|---|---|---|---|---|---|
| `talk` | 1 | 0.54 s | +2 | set | The card begins to listen: the first two notes of the mark |
| `talk-end` | 1 | 1.49 s | +3 | set | The card has heard everything: the third note |
| `written` | 1 | 2.60 s | +7 | set | The page is written: the fourth note completes the mark |
| `type` | 3 | 22 ms | -15 | set | A word appears on the display |
| `page` | 1 | 0.23 s | -4 | set | A page turns |
| `request` | 1 | 2.14 s | +6.5 | set | An agent asks for permission: three notes, the question of the film “Life Cards” |
| `allow` | 1 | 2.19 s | +7 | set | Allowed: the question gets its last note |
| `deny` | 1 | 1.17 s | +5 | set | Denied: back to the first note |
| `later` | 1 | 1.89 s | +3.5 | set | Later: put aside, left open |
| `touch` | 1 | 2.13 s | +4.5 | set | Two cards touch |
| `sent` | 1 | 0.46 s | +1 | set | A message is sent |
| `message` | 1 | 1.29 s | +4.5 | set | A message arrives |

### Games

| Name | Files | Length | Level | Source | For |
|---|---|---|---|---|---|
| `slot` | 1 | 0.20 s | +2 | set | A cartridge goes in |
| `slot-out` | 1 | 0.12 s | 0 | set | A cartridge comes out |
| `count` | 10 | 92 ms to 0.14 s | -5 | set | Counting up, moving through a list |
| `step-left` | 2 | 45 ms | -11 | set | A step, left foot |
| `step-right` | 2 | 46 ms to 47 ms | -11 | set | A step, right foot |
| `jump` | 1 | 0.16 s | 0 | set | A jump |
| `jump-high` | 1 | 0.21 s | +1 | set | A high jump |
| `land` | 2 | 0.11 s | -2 | set | The landing |
| `land-high` | 1 | 0.17 s | +1 | set | The landing after a high jump |
| `take` | 10 | 0.65 s to 1.00 s | +3 | set | Something is found: ten steps of the scale, so that a run of finds becomes a tune |
| `near` | 5 | 0.40 s to 0.49 s | 0 | set | A near miss |
| `hit` | 1 | 0.25 s | +4 | set | A collision |
| `over` | 1 | 2.40 s | +5.5 | set | The round is over: the mark backwards |
| `best` | 1 | 2.60 s | +7.5 | set | The best round so far |
| `hundred` | 8 | 0.93 s to 1.27 s | +2 | set | Another hundred points: the mark, small and quick |
| `place` | 1 | 2.60 s | +5 | set | A new place: three notes on the piano |
| `home` | 1 | 3.39 s | +6 | set | The day is over: the mark on the piano |
| `friend` | 1 | 1.37 s | +4 | set | A friend comes along |
| `friend-in` | 1 | 1.05 s | +3 | set | The friend steps into the puddle instead |
| `splash` | 1 | 0.36 s | +3 | set | A step into a puddle |
| `dip` | 1 | 0.58 s | +3 | set | A fall into deep water |
| `bell` | 1 | 0.95 s | +3 | set | The bell of a bicycle |
| `wind` | 1 | 0.83 s | 0 | set | A gust of wind |
| `cat` | 1 | 0.31 s | +3 | set | A cat arrives |
| `paw` | 1 | 0.11 s | -3 | set | A paw strikes something away |
| `ping` | 10 | 0.16 s to 0.26 s | -1 | set | Something comes in: ten notes from left to right |
| `pulse` | 1 | 94 ms | -8 | set | The beat |
| `ring` | 1 | 0.67 s | +3 | set | A telephone rings |
| `window` | 1 | 0.13 s | +1 | set | A window opens in the way |
| `window-shut` | 1 | 0.48 s | +1 | set | The window is closed by hand |
| `words` | 1 | 0.14 s | 0 | set | A balloon of speech bursts into its words |
| `full` | 1 | 1.46 s | +3 | set | The moon is full |
| `hush` | 1 | 3.00 s | +5 | set | Do not disturb: everything falls asleep |
| `alarm` | 1 | 0.35 s | +3 | set | A friendly alarm clock |
| `note` | 15 | 0.77 s to 1.64 s | 0 | set | The right step in the dark: a music box of fifteen notes |
| `tick` | 1 | 55 ms | -4 | set | A clock in the hall |
| `tock` | 1 | 61 ms | -4 | set | The same clock, the other beat |
| `lamp-on` | 1 | 2.13 s | +2 | set | A lamp goes on |
| `lamp-off` | 1 | 0.45 s | 0 | set | The lamp goes out |
| `flame` | 1 | 0.58 s | -1 | set | A candle is lit |
| `flame-back` | 1 | 1.72 s | +3 | set | A light is won back |
| `puff` | 1 | 0.42 s | 0 | set | A candle is blown out |
| `door` | 1 | 1.80 s | +3 | set | A door opens |
| `door-shut` | 1 | 0.40 s | +2 | set | The door is locked: a knock |
| `clang` | 1 | 0.72 s | +3 | set | A foot in a saucepan |
| `thunder` | 1 | 1.05 s | +2 | set | Thunder, far away |
| `thunder-near` | 1 | 1.06 s | +5 | set | Thunder, near |
| `think` | 1 | 0.92 s | +2 | set | A picture comes to mind |
| `think-ask` | 1 | 1.22 s | +2 | set | Where was it: a question, left open |

### Recorded

| Name | Files | Length | Level | Source | For |
|---|---|---|---|---|---|
| `tape-record` | 1 | 0.27 s | +3 | take | The record key of an old recorder |
| `tape-stop` | 1 | 0.19 s | +1 | take | The stop key of the same recorder |
| `glass` | 1 | 0.34 s | +1 | take | A tea glass is put down |

## Make them again

```bash
source studio/env.sh
python3 studio/audio/sounds.py media/sounds --takes=<generated material>/audio --page=site
```

The same input gives the same files. `--page=site` alone writes only what the landing page needs: one file with the sounds that are played on instruments, and the numbers from
which the page computes all the others. This text and the table are written by the program; change them there.

## Licence

Our own work, made with our own tools ([`studio/audio/sounds.py`](../../studio/audio/sounds.py)): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), credit
"ANet Card / ANetResearch". Glockenspiel and felt piano are recorded notes from VSCO 2 Community Edition by Versilian Studios (CC0 1.0). `tape-record`, `tape-stop` and `glass` were recorded by a model
(`doubao-seed-audio-1-5-261128`) and are cut, cleaned and levelled; these files and the preview carry the record on generated content (key `AIGC`), which stays with them.
