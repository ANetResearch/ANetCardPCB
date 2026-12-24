# Sound

Four layers: music, voices, rooms, key sounds. `film/film.py` mixes them; `edit-list.md` describes the entries. Nothing that is heard may claim more than the product does, and the key sounds
are described as made in post-production.

## Music: `audio/score.py`

The music is code. One function for each piece writes notes in beats; `audio/engine.py` plays them with recorded notes (VSCO 2 Community Edition, CC0) and computed 8-bit voices. The same code gives the same file.

```bash
python3 audio/score.py save60 "$LAUNCH_ROOT/music"        # one piece; "all" for every piece
```

- **Tune.** The main film uses "Ah ! vous dirai-je, maman" (France, 1761, public domain). All other tunes are original. No recording and no tune of others without a licence.
- **Mark.** Every film ends with the same four notes, 1 5 9 10 of the key, at the moment at which the A key goes down (`Piece.chime`).
- **Order of work.** First the times of the picture, then tempo and bars, so that the important moments fall on beats. `save60` has 72 beats a minute: one bar lasts 3.333 seconds.
- **Instruments.** `p.pno` old upright piano, `p.bow` cello, viola, violin, `p.chip` square wave, `p.bass` triangle wave, `p.tick` short noise.
- **Under a voice** almost nothing: two or three long notes. Silence is allowed.
- Enter a new piece in `PIECES`, in `MUSIC` of `../media/index.py`, and in the edit list of its film.

## Voices

| Voice | Model | Tool |
|---|---|---|
| Chinese narrator, old and young people, room sounds | Doubao | `kind: voice` in a job file for `ai/batch.py` |
| English narrator | Gemini speech | `kind: speak` |
| Dialogue inside a scene | The video model makes it together with the picture | `ai/autodl.py` |

1. Write the prompt as a situation, not as a style: who speaks, how old, to whom, where, how far from the microphone, what happens in the voice, then the words. [prompts.md](prompts.md) has examples.
2. Record all lines of a narrator in one take. Single lines never fit together.
3. Make four or five castings and compare them without names, in several orders. Listen on a phone as well.
4. `python3 audio/lines.py take.wav` prints begin, end and loudness of every spoken line. Enter the cuts in `audio/voices.json`, then `python3 audio/cut.py audio/voices.json <recordings> <out>`.
5. A person who speaks in the picture: the recording comes first and drives the picture (`"drive"` in a video job), then `film/retime.py` brings the clip from 30 to 24 pictures a second.
6. A sung line passes `audio/sing.py`: only notes that stand beside the accompaniment are moved, by half a semitone at most. The score follows the singer.

Scenes with their own sound pass `audio/dialogue.py`: `films/dialogue.json` holds begin, end and wanted loudness of every line. The tool levels the lines, cleans the noise a little and lets the room go on after the last
word, because a scene must not end abruptly.

No voice may imitate a real person. No child's voice may praise the product.

## Rooms and keys

Rooms are mixed at −36 to −44 LUFS and begin a little before their picture. Key sounds are computed in `film/film.py`, function `fx`: `key`, `up`, `snap`, `tick`, `recorder`. The click falls on the picture in which the key
reaches the bottom.

## Loudness

Every spoken line is 8 to 12 LU louder than music and room. `duck` (dB) lowers the music below any voice; below the sentences that carry a film an envelope lowers it further by hand, `music('save60', env=[[53.2, -2],
[53.6, -6], …])`. Below 6 LU a line is lost on a phone. A scene film gets the tone of its place below the whole scene (`amb`), because generated clips fall silent between the lines.

At the end the narrator says the line that is shown on the screen, or nothing: two different sentences at once are both lost.

`film.py` prints loudness, true peak and range of every mix. −14 LUFS and −1 dBTP are reached by three passes of a limiter; if a film pumps, lower single entries, not the target. Last test: a phone speaker at low
volume, where every spoken word must still be understood.
