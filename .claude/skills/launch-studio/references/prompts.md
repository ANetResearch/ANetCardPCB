# Prompts that worked

All prompts of the campaign are in `ai/prompts/*.json`, in the form in which they were sent. Copy the nearest file and change it; do not begin from an empty page.

```bash
python3 ai/batch.py ai/prompts/true-scale.json "$LAUNCH_ROOT/plates" t-lean-16x9 --jobs=3      # one job of a file; finished files are kept
```

A job: `{"name": "kettle-16x9", "kind": "image", "size": "2048x1152", "refs": ["gen/lay/kettle-16x9-ref.png"], "prompt": "{{layout}} … {{look}} {{none}}"}`. Texts under `common` replace `{{…}}`. `gen/` in front of a
file means `$LAUNCH_ROOT`. Kinds: `image`, `nano`, `video` (`first`, `last`, `drive`, `seconds`), `voice`, `speak`. The first reference picture has the most weight. Every result keeps its prompt beside it as `<file>.json`.

Order of the parts: what must stay, what the stand-ins become, who and what happens, the look, what must not appear.

For every order: all people are invented, children appear only in ordinary family situations, no real person, brand or existing game character is asked for, and model variants offered for adult content are not used. Every
call is written to the ledger (`GRAVITEX_LEDGER`), without the key.

## A scene around the exact card (`true-scale.json`, `world-plates.json`, `sill-flour.json`)

> The first picture is a layout render with exact sizes and an exact camera. Keep its camera, perspective, framing and the exact position and size of every object. The small cream-coloured device with the black cross key is finished: keep it
> exactly as it is - the same place, size, perspective, outline with the cut upper left corner, colours, keys, lettering and display. It is as small as a bank card and exactly as large as the audio cassette beside it.

> The grey stand-ins are only place holders and become real things of exactly the same size and place: the long dark box becomes the old black portable cassette recorder of the second picture, now almost forty years older, scratched and a little
> dusty, piano keys along its front edge, tape window behind them, speaker grille at the left; […]

> Shot on 35 mm film, natural light, fine grain, soft highlights, honest documentary realism, restrained palette of cream, pale green and brown. True skin with pores, natural hands with exactly five fingers each. Not glossy, not an advertisement
> look. No other text, no other numbers, no logos, no watermark.

- Name every stand-in and say what it becomes. One that is not named becomes something else.
- People who return in several pictures: make a sheet of portraits first (`cast.json`), then hand the portrait in as a reference and describe clothes and age again.
- Do not use brand names, not even to exclude them. "A small cream-coloured device with a black cross key" is enough.

## A card in a hand (`world-plates-2.json`)

> The picture is a montage: an exact render of a small device was laid over a photograph. Make one real photograph of it with exactly the same framing: every edge of the frame, the person, the clothes, the background and the light stay as they are.
> […] Repair only the narrow zone around it: the fingers really hold it, natural contact and soft contact shadows, no gap, no bright rim, no cut-out look, exactly five fingers per hand.

Size, if the model draws the device too large: "only as large as a bank card: 89 millimetres wide and 58 high; the tip of an adult thumb is as wide as its whole black cross key and covers a red key completely; an adult hand is more than twice as
long as the device is wide."

## Movement (`true-video.json`, `save-video.json`, `family-video.json`)

> Static locked camera: no pan, no zoom, no drift, no cut, one continuous take. The small cream-coloured device, the audio cassette, the recorder, the table, the window and the walls do not move or change at all.

> Natural small movements, realistic timing, stable face and hands with five fingers, documentary film look, no text appears.

- Describe the movement of one person, with seconds: "after one second it lifts a little, […] presses it down softly at about two seconds and keeps it pressed for about two seconds, then lifts off".
- Say what stays still, one thing after the other. What is not named begins to drift: curtains, steam, clouds.
- Ask for two seconds more than the cut needs.
- A person who speaks or sings (`driven-video.json`): first frame and finished recording together; "his mouth stays closed" for everybody else in the picture.

## Scene films with sound (`h3-zh.json`, `h3-en.json`)

`python3 ai/autodl.py run <jobs.json> <out>` makes up to 15 seconds with picture, dialogue and room. Every job repeats the same two texts, one for the film and one for the card, and then lists the shots with their times.

- Give the framing of every shot as a reference picture, with the device at its true size.
- "All lines and actions are finished before second 13; during the last two seconds the picture just rests quietly": without it the scene stops in the middle of a movement.
- "Each person moves the lips only while speaking their own line and listens with closed lips."
- "There is always exactly one device in the picture": otherwise a second one lies on the table.
- Plain shoes and clothes: the model likes to add stripes that belong to a brand.
- Seeds are recorded. Make several, choose one, and look at every hand.
- The card in these scenes is drawn by the model. Keep it small and dark, never show it in close-up, and say so in the text of the post.

## Pixel pictures (`pixel.json`, `cards.json`, `continue.json`)

> Original pixel art scene, strict pixel grid of about 204 by 136 pixels, every pixel an exact square enlarged ten times without any smoothing. Limited palette of about 24 muted colours: […] Clean clusters, selective dark outlines, flat shading in
> two or three steps, no gradients, no dithering noise, no anti-aliasing, no blur. […] No text, no letters, no numbers, no logos, no brands, no user interface, no frame or border. Do not imitate characters, places or the style of any existing game.

What comes back only looks like pixels. `pixel/pixelate.py` reduces it to a true grid with one palette for all pictures. Layers that move against each other are ordered on a flat `#FF00FF` ground and cut out.

## Voices (`narrator-zh.json`, `father-zh.json`, `speech-en.json`)

> 冬天的下午，很安静的厨房。一位四十四岁的中国女性，中学数学老师，普通话标准，说话平实、干脆，嗓音中低，刚收拾完碗筷，坐在餐桌边，跟多年的老同学随口说起自己的爸爸。

> 她用平常聊天的声音说，不压低嗓子，没有气声，不拖长音，不叹气，不煽情，也不像播音员或广告配音；一句说完，自然停一下，再说下一句。没有音乐，没有别人的声音。她说道：“……”

- A person, a room, a listener, a reason to speak. "Warm" and "moving" produce an actor; a tired teacher after the washing-up produces a voice.
- Put "……" between the lines, so that they can be cut apart.
- Rooms: "没有人说话，没有音乐，没有旁白，只有环境声，录音干净，近距离，自然。"

## Reviews (`world-review.txt`, `copy-en-review.txt`)

Give the reviewer a role, the rules that bind, the pictures with numbers, and closed questions: "Which of these pictures contradict their line?" Ask for problems only and for a numbered list with a limit. Reviewers often report faults
that are not there, above all in small contact sheets. Open the picture and look before changing anything.
