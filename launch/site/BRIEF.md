# ANet Card landing page: brief

What the page is for, how it looks and speaks. For whoever works in `launch/site`; how it is built is in `README.md`.
Facts come from `launch/brief/facts.md`. Where a text of the page and a fact disagree, the text is wrong.

## 1. Purpose

One job: somebody who has never heard of ANet Card understands it, likes it, and joins the waiting list on the first screen.
Languages: English (US), French, Spanish; a Chinese edition of its own right.

- Position: **a voice diary in the form of a personal agent**, in production. Never a console, handheld or game device.
- No price, no date of delivery, no early-bird offer. The invitation is to be the first to know.
- People make friends by touching two cards together; their agents get to know each other (Kindred).
- Privacy first, said plainly.
- Few words. If a line can go, it goes.

## 2. The idea of the page

**The page is operated like the card.** The card on the first screen is alive: every key, the wheel and the switch answer, it hears
what is said and writes it down, it plays when it is left alone, and one can play on it. The keys of the page are keys of the card.
Nothing moves without a reason, nothing makes the reader wait, and the scroll belongs to the reader.

## 3. Look

The measure is the four-panel colour picture: matte plastic in the light of one soft lamp at the upper right, a greige studio,
a nearly black cross key, burgundy A and B, a black window, a shadow that falls to the left (`src/assets/img/colour-*.jpg`).

- **Ground**: full-width bands, no boxes: paper `#E8E5E2`, greige `#D9D5D1`, lilac-grey `#C9C3C7`, smoke `#8B8885`, night `#1C1B1F`. The
  card, its shadow and the ground are one picture without a seam, live and as a poster.
- **Ink** `#1C1B1F`, soft ink `#524D4B`. Berry `#87304A` and `#8D3751` are the only accent. Logo red `#E93024` only in the logo and the smiley.
- **Type**: Inter variable, self-hosted. Headlines grow with the window, sentence case, with a full stop. Text never under 16 px. The pixel
  face stands only on the display of the card and on the small tags beside diary lines.
- **Grid**: twelve columns, margins of five percent, up to 1920 px. One strong thing per screen.
- **Photographs**: real life, as somebody in the family would have taken them, with a telephone or a reflex camera: young, lively,
  children, warm; moments, not poses. The card in its true size (89.2 mm wide) and right in every detail. Generated pictures carry their
  label and the record of generated content in the file.
- **Icons**: one family of drawn lines on a 24 grid; a sign with two states changes its shape. No emoji, no character used as a sign.
- **Movement**: one vocabulary, short, interruptible, `transform` and `opacity`. Nothing is drawn because somebody scrolls.
  `prefers-reduced-motion` gets still pictures.
- **Sound**: on from the start, as far as browsers allow it (they wait for the first press); quiet; one switch.
- Avoid what says "made by a machine": purple gradients, glass cards, icon grids, badges in rows, invented testimonials, exclamation marks.

## 4. Order

0. **Bar**: wordmark, one control for the languages, sound, "Join".
1. **First screen**: headline, one line, the email field with its key, the living card.
2. **Hold. Talk. Let go.**: the gesture, and the page of the diary that it leaves.
3. **Small things count**: people and what they said; the film.
4. **It asks before it acts**: a real request, answered with the keys of the card. "Deny" is chosen at the start.
5. **Kindred**: two cards touch, both show the same four digits, both people press A.
6. **Yours, not ours**: the microSD card you can take out, one statement, four facts.
7. **Open view**: what is inside, and that the board files are public.
8. **Four colours**: the choice goes with the sign-up.
9. **Waiting list**, **questions**, **foot** with company, address, notices, licences and privacy.

## 5. What may be said

- It listens when a key is pressed. There is no wake word. All-day recording is a setting that is off by default: never write that it can
  only record after a key press.
- Recordings are written to a microSD card that can be taken out: ordinary WAV files and a text file.
- Understanding speech needs a computer or a service. On this page the recogniser runs in the reader's browser and nothing is sent.
- Messages between cards are sealed end to end; the hub that relays them cannot read them.
- Friends are added in person: the same four digits on both cards, both people press A.
- An agent's request shows who asks, what, the risk and the time left. A high-risk request can only be denied on the card.
- Kindred passes on a small note that its owner wrote and read; never recordings, never the diary. It can be taken back.
- The board design files are public under CC BY-SA 4.0; the case files are published as STEP and STL.

Never say or suggest: offline AI, "everything stays on the device", encrypted storage on the card, battery life, weight, a price, a
shipping date, NFC tapping, health effects, comparisons with other products, superlatives, secret recording, quotes or numbers of
users, trademarks of others.

## 6. Notices

- Pictures of the product are 3D renderings; appearance and specifications may change. People and scenes in pictures are generated.
- Joining the list is free and is not an order. Sign-up from 16 years. No cookies, no trackers, no third-party requests except the
  published copies of the speech model that the privacy notice names.
- The controller is Chatchat Technology (HK) Limited, Room A5, 7/F, Astoria Building, No. 34 Ashley Road, Tsim Sha Tsui, Kowloon, Hong
  Kong (`config.json`). Name and address stand in the foot, on the privacy page and in every mail of the list.

## 7. Language

- English: US spelling, plain, warm, dry humour once or twice. "email", "microSD card". Subject is "the card" or "you", seldom "the agent".
- French: vous; France typography (U+202F before ; ? !, U+00A0 before : and inside « »); « garder », not « enregistrer », for keeping a line.
- Spanish: tú, neither vosotros nor voseo; ¿ and ¡ rules.
- Chinese: written, not translated; the tone of the campaign (`launch/copy`); punctuation and spaces by the rules.
- No exclamation marks, no buzzwords. Feelings are shown by things (bread, a blue bicycle, 3 a.m.), not named.
