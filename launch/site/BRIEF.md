# ANet Card landing page: brief

Binding for everybody who works in `launch/site`. Facts come from `launch/brief/facts.md` and the owner's decisions below;
where this brief and a research note disagree, this brief wins.

## 1. Purpose

A standalone page for readers outside China who may back a crowdfunding campaign later. It has one job: a person who has
never heard of ANet Card understands it, likes it, trusts it, and leaves an email address for the waiting list.
Three complete languages: English (US), French, Spanish (neutral Latin American and Spain).

Owner's decisions (2026-12-24)

- Position: **a voice diary in the form of a personal agent.** Never a console, handheld, game device, "HANDHELD GAME SYSTEM".
- Planned price **USD 39.90**. Always written as a plan, never as an offer, never crossed out, no early-bird comparison.
- Social: people make friends by touching two cards together; their agents get to know each other (section 6).
- Privacy first, said honestly (section 5).
- WebGL with three.js. Classic Nintendo calm, and the look of the four-colour reference: matte plastic, greige studio, soft light.
- The page must feel sincere. Playdate's site is the benchmark for tone and care, not a template: copy nothing from it
  (no yellow or purple, no "The System. / The Design.", no crank jokes, no speech bubble "Hello.", no rotated sticker).

## 2. The idea of the page

**The page is operated like the card.** Its buttons are the card's keys: the main action is a round berry A key with its
label beside it, the way back is B, small options are the grey pills. The card itself stands on the page in real time, with
its real keys, its real display pages and its real board inside. You hold A, you see it listen, you let go, and a diary line
is written. Nothing on the page moves without a reason, and nothing pretends.

One card travels through the page (one canvas over the window, transparent, above the text); it turns, comes nearer, meets a
second card and opens as the reader scrolls. The ground behind it changes calmly between the tones of the four colourways.
Where a photograph says more than a live card, the page shows the photograph: the scenes with people, the four colours, and
the chosen colour beside the form.

## 3. Look

The benchmark is the owner's four-panel colour picture: matte plastic in the light of one soft lamp at the upper right, a
greige studio, a nearly black cross key, burgundy A and B, a black window, a shadow that falls to the left. The four stills
made from it (`src/assets/img/colour-*.jpg`) are the measure for the live card, the keys of the page and the grounds.

- **Ground** (full-width bands, no cards, no boxes): paper `#E8E5E2`, greige `#D9D5D1`, lilac-grey `#C9C3C7`, smoke `#8B8885`,
  night `#1C1B1F`. Where the card stands in the light of the studio (opening, request, form) the band is a sweep: the wall
  (paper), the fold `#D6D2CE` where wall and floor meet behind the card, the floor `#DDD9D5`, paper again at the foot. Night,
  smoke and lilac carry one soft pool of light behind the card. No other gradients, no hard step between two grounds that
  nearly match. The card, its shadow and the ground are one picture without a seam, live and as a poster.
- **Ink** `#1C1B1F`, soft ink `#524D4B`, quiet ink `#7A7471` (only for large words that wait their turn). Berry `#87304A` for
  links, focus and the light of a choice, `#8D3751` for the caps of the keys (measured on the stills); it is the only accent.
  Logo red `#E93024` only inside the logo and the smiley. A sheet of paper is `#F8F6F3`.
- **Type**: Inter variable (self-hosted, subset Latin and Latin-1 plus œ Œ Ÿ, WOFF2). Headlines grow with the window: the
  opening 88 px at 1280 and 128 px at 1920, the others 60 and 88, weight 760 to 780, tracking about -0.04 em, sentence case,
  short, with a full stop, set so that the first letter stands optically on the edge of the text below. Text 430, 17 to 21 px,
  never under 16 px (only the label on generated pictures has 13), 50 to 68 characters per line. Numbers tabular. A pixel font
  (Fusion Pixel 12, integer multiples only) appears only for the small "save slot" tags such as `SLOT 1  07:42` beside diary
  lines. No other face.
- **Grid**: twelve columns between margins of five percent, up to a page of 1920 px. The content reaches both margins; text
  columns begin on the same lines from section to section. Never the same composition twice in a row.
- **Space**: generous. One strong thing per screen. Left-aligned text; centred only for the closing line.
- **Pictures**: documentary, natural light, real situations, adults only, true scale of the card (89.2 mm wide). Each picture
  with generated people carries its label inside the picture, top right, clear of every face at every width: "AI-generated
  scene, product is a 3D rendering", and the record of generated content in its file.
- **Motion**: 150 to 350 ms, ease-out; the card moves with slow springs, never spins in a void. Native scroll, no scroll-jacking,
  no parallax text, no cursor effects, no particles, no glow orbs, no marquee, no counters. `prefers-reduced-motion` gets still pictures.
- **Sound**: off by default; a small visible switch "Sound". When on: key clicks and the four-note mark, synthesised with Web Audio.
- Avoid everything that says "AI-made page": purple gradients, glass cards, icon grids with three equal columns, emoji,
  badges in rows, "Trusted by", invented testimonials, exclamation marks, stock office pictures.

## 4. Order and content (English master; French and Spanish are written, not translated)

0. **Bar**: wordmark, languages EN / FR / ES, sound switch, small A key "Tell me when it's ready".
1. **Opening.** One photograph fills the first screen from edge to edge; the card takes more than half of the window's width, on a
   phone nine tenths. Headline: "A diary you talk to." Text: "Hold A, say what happened, let go. ANet Card writes it down and keeps
   your voice on a memory card you can take out." The A key, "Hold A", and beside it "Try it. Your microphone stays off." Planned
   price and status in one quiet line: "Planned price USD 39.90. In development." Nothing else.
   While A is held (mouse, touch, or the A key or Space on the keyboard) headline, lead and price step back; only the pressed key
   with its running time stays, and the room goes quiet: ground and bar darken to a pool of light about the card, so that its lights
   and its display are what shines. The card comes nearer in every window, also in the low ones of laptops, and stays complete: its key
   goes down, the lights answer, the display shows the talk page and the clock runs. On release a diary line is typed on the display;
   then the light and the headline come back and the line stands, large, with its slot tag, where the lead was. On phones card,
   headline, lead and the A key stand on the first screen also between the bars of the browser (390 x 664); on a phone held
   sideways and at 200 per cent they stand side by side.
2. **Hold. Talk. Let go.** The gesture in three beats, tied to scroll; the three words are the headline, the one that the display
   follows has full ink. The card stands at the left in the same studio as in the opening, turned to the words. Then what is left: a sheet of ruled paper with slot tag, date, length, title, two entries and one box to
   tick, every line of text on its rule.
3. **Small things count.** Opens with a film of 48 seconds, five people in five voices, as soon as its files are there (section 8);
   until then with the picture of its first scene. Then three pictures of three sizes, each with one diary line and its save slot.
   People of different ages and places. No product claims here.
4. **It asks before it acts.** The agent. "An agent can do things for you. It should not decide for you." The bridge from diary to
   agent: the card is also the doorbell of the reader's personal agent. The display shows a real request page: the cross key
   chooses, A confirms, "Deny" is chosen at the start. The reader's keys stand under the keys of the card. One honest line:
   "This part works today: we approve our own coding agents with it."
5. **Kindred.** Two cards meet, across the whole window (section 6).
6. **Yours, not ours.** Privacy (section 5), on the night ground: the upper edge of the card with the microSD card half out of its
   slot, one statement, four claims.
7. **Real keys, open inside.** The card opens: front, keys, rubber pads, board, battery, back. Facts only: 89.2 x 57.6 x 11.0 mm;
   "the cross key, the A and B keys and the rubber pads we grew up with" (no brand names); four-layer board with gold pads; the
   board files are published under CC BY-SA 4.0 (link).
8. **Four colours.** Cream, Two-tone, Lilac-grey, Smoke: four photographs of the exact card, two by two, edge to edge, on a wide
   window all four in one view with name and line beside each card. The whole picture is the choice. The choice changes the live card in the other sections and the picture beside the form, and goes with
   the sign-up.
9. **Where we are.** Three columns with dates and three states: works today / designed / still to do. They say what does not exist
   yet: no finished unit, no photograph, no certification, no shipping date.
10. **Waiting list.** The chosen colour as a large picture; beside it one field "Email", the chosen colour, an unticked consent
    box, the A key "Tell me when it's ready". What we send: "One mail to confirm, one when it can be backed, at most one a month
    in between. Leave whenever you like."
11. **Questions.** Eight to ten, asked the way a sceptic asks: Is it always listening? What happens to my voice? Does it need a
    phone or a subscription? What does it not do? Why keys? When? Who are you? Is it a game device? What if you go away?
12. **Foot.** Company line and address (configurable), notices (section 7), links to the repositories, the films, privacy notice, languages.

## 5. What may be said

States, shown as small tags in the reader's language: **Works today** (on our prototype boards, firmware 0.6.2) / **Designed** / **In development**.

True and allowed

- It starts listening when you press a key. There is no wake word. All-day recording exists as a setting, is off by default, and runs until
  it is switched off: never write that it can only record after a key press (corrected 2026-12-24).
- Recordings are written to a microSD card that you can take out: ordinary WAV files and a text file. (Works today)
- Understanding speech needs a computer or a service. Today: questions you ask while holding A can go to our app on the owner's Mac at
  home or to an online speech service; turning recordings into text and diary pages needs the online service, the Mac does not do that yet
  (corrected 2026-12-24). In the finished card you will choose, and the service will be named. (In development)
- Messages between cards are sealed end to end and relayed by a hub that cannot read them. (Works today)
- Friends are added in person: both cards show the same four digits, both people press A. (Works today)
- An agent's request wakes the card (in quiet hours it waits without a sound) and shows who asks, what, the risk and the time left;
  "Deny" is chosen at the start; high-risk requests can only be denied on the card. (Works today)
- English, French and Spanish speech and pages on the card: In development. The display on this page is shown in English.
- Board design files are public. Case files are published as STEP and STL.

Never say or suggest: offline AI, "everything stays on the device", encrypted storage on the card, battery life, weight,
shipping date, "secure" as a slogan, NFC tapping, wireless names with trademarks (say "short-range radio"), water resistance, health or
wellbeing effects, memory aid for the elderly, anything for children, comparison with other products, superlatives, secret or
silent recording, "Game Boy", "Nintendo" or "GBA", "TF card" (say microSD card), user numbers, quotes from users.

If a sentence could be misunderstood, add the limit in the same paragraph, not in a footnote.

## 6. Kindred (In development)

The owner's idea: two people touch their cards, and their agents mingle a little of their souls and understand each other better.
On the page it is called **Kindred** (FR « Affinités », ES «Afines»). One warm sentence, then the exact facts:

- Two cards touch. Both show the same four digits and the first name of the other person.
- Each person sees word for word what the own card would pass on: a small note that you wrote and read: how to address you, what you
  like, what you are busy with, what your agent should respect ("no calls after nine"). Never recordings, never the diary.
- Only when both press A are the notes exchanged. "Name only" is always possible. A note can be taken back and expires by itself.
- From then on your agent knows a little about your friend, as much as the friend wanted, and can say: "Lea does not eat nuts."
- Tag: In development. Adding friends in person with the four digits works today.

The scene: two cards in different colours approach, touch at the upper edge, the lights of one run over to the other, both displays
show 7316 and half a smiley each that becomes one whole face across the two displays.

## 7. Notices (all three languages; the FCC text stays in English and gets a translation below it)

- "This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may
  not be, offered for sale or lease, or sold or leased, until authorization is obtained." In the foot and beside the sign-up form.
- "The pictures of the product are 3D renderings of our design files. The product is in development; appearance and specifications may change."
- "Scenes with people are generated with artificial intelligence. The people do not exist." Under the film: "AI-generated scenes and
  voices. The product is a 3D rendering."
- Joining the list is free and is not an order.
- Sign-up from 16 years. No cookies, no trackers, no third-party requests of any kind (fonts, scripts, analytics, video, captcha).
- The controller is Chatchat Technology (HK) Limited, Room A5, 7/F, Astoria Building, No. 34 Ashley Road, Tsim Sha Tsui, Kowloon,
  Hong Kong (`config.json` -> `company.name`, `company.address`, `company.email`). Name and address stand in the foot, on the privacy
  page and in every mail of the list; the form names the company and links to the privacy page. The address is not translated and
  breaks after a comma only. No text claims an address or a representative in the EU or the United Kingdom.
- Privacy page per language. Its last line links to `licenses.txt`, the licence texts of the software and the fonts in the page.

## 8. Technique

- `launch/site/` is self-contained: `package.json` (pinned versions), `build.mjs` (Node 22, no framework) builds `dist/en|fr|es/index.html`,
  privacy pages, hashed assets, `hreflang`, Open Graph pictures, a small sitemap, `404.html`. Works under any base path (`BASE=/ANetCardPCB/card/`).
  Build fails on a missing text key, an unknown key, a line that is too long for its place, or a budget overrun.
- three.js r188 `WebGLRenderer`, one canvas, drawn on demand, paused off screen. The light is that of the stills: their tone curve, one
  lamp with a shadow map that is drawn again only when something has moved, a room made of the same lamps, a cast shadow on the
  floor; display texture `toneMapped: false`. The colours of the live card are fitted to the stills by measurement.
  Models: case GLB about 44 k triangles with baked ambient occlusion, keys as separate nodes with their pivots, board GLB loaded only when needed,
  meshopt compression. No post-processing, no HDR download. The four colourways are material parameters (Smoke: thin translucent shell that shows the board).
- The display is a 320 x 172 canvas drawn by `launch/studio/ui/screens.js`, the redraw of the firmware's pages. Do not invent pages, except for
  the two pages of section 6, which are marked as a design.
- The page is complete without WebGL and without JavaScript: posters of the live scene (AVIF and WebP, transparent, with the card's shadow,
  on the ground of the band; JPEG as a fallback) are the largest content element, text and form are plain HTML.
- The film is self-hosted, in a native player with captions in the reader's language, 16:9, and 9:16 on phones. Nothing plays by itself, and
  the video is fetched only when the reader presses play. It counts for no budget. Without its files the section opens with a picture; the
  build warns and does not fail.
- Budgets: HTML, CSS, fonts, first poster and boot script 260 KB; everything on first view 900 KB; the whole page 6 MB; LCP under 2.0 s on
  a simulated 4G phone; CLS under 0.02; no long task over 200 ms after the first input; idle CPU near zero.
- Accessible: WCAG 2.2 AA, keyboard first (the cross key follows the arrow keys only while the card has focus), visible focus, live regions
  for the display text, captions for the film, 44 px targets, zoom to 400 %, readable at 320 px width, forced colours.
- Form: `POST` to `config.json` -> `form.endpoint`. Double opt-in, plain-text mail, one-click unsubscribe, rate limit, honeypot, no open tracking,
  consent text and version stored with the address. The host and the mail service of the list do not exist yet, so no endpoint is
  configured and the list is kept by hand: the page shows no fields that save nothing, and the key opens a ready-made mail to the company
  with the chosen colour and the words of the consent.
  `server/` holds a complete reference service (Cloudflare Worker with D1, and the same logic for Node with SQLite), with tests.
- Quality is checked by scripts in `test/` with Playwright: three languages, widths 320, 390, 768, 1280, 1920, reduced motion, no WebGL, no JavaScript.

## 9. Language

- English: US spelling, plain, warm, dry humour allowed once or twice. "email", "microSD card". Subject is "the card" or "you", seldom "the agent".
- French: vous. France typography (U+202F before ; ? !, U+00A0 before : and inside « »). Whole page in French (loi Toubon), including alt texts, form
  errors, mails. « garder », not « enregistrer », for keeping a line. IA, not AI.
- Spanish: tú, no vosotros and no voseo, sentence case, ¿ and ¡ rules, "Avísame", not "lista de espera" as a heading.
- No exclamation marks, no buzzwords (capture what matters, second brain, seamless, revolution, unleash, companion, journey).
- Humour never at the cost of people; feelings are shown by things (bread, a blue bicycle, 3 a.m.), not named.

## 10. What the second round changed (2026-12-24)

The idea, the order, the honesty and the texts of the first round stay. Changed: the grounds from a yellowish paper to the neutral
greige of the stills, with a studio sweep behind the card; the light of the live card; its size; the twelve-column grid and
headlines that grow with the window; the opening while A is held; the sheet that the gesture leaves; three pictures of three sizes
and the place for the film; the reader's keys under the keys of the card; the pair of Kindred across the window; the microSD card
half out of its slot; four photographs as the choice of colour, and the chosen one beside the form. New texts: the bridge from
diary to agent in section 4, the texts of the film. Internal working papers of the copy writers are no longer in this folder.

When scene and page were joined (2026-12-25): the room goes quiet while A is held; the gesture has the studio of the opening, its card
turned to the words; the halves of the smiley in Kindred stand on the middle of the cards, so that they make one face, and the table
is lit; all four colours in one view on wide windows; the A key on the first screen of phones, upright and sideways; the film with
its key and the label of generated pictures on the cover; the company named, with its address.
