# Copy keys

One line for each key of the English copy: where it stands, how long it may be, and what a writer must keep. French,
Spanish and Chinese are written by a writer of that language, not translated; English is never the longest reason for a line.

**max** is the room that the layout gives a text (the numbers behind the keys in `src/template/*.mjs`): the build fails when a
text needs more. Link marks `[text](key)` count as `text`. `key[]` stands for every element of a list. **EN now** is the longest
English text today. The words that a reader sees on the page are counted too (`budgets.words` in `config.json`;
`node build.mjs --words` prints them): the page is meant to stay short.

## Rules for every language

- Few words. One idea on each screen. Plain, exact, warm, a little dry; headlines in sentence case with a full stop.
- The product is in production: no "planned", no "in development", no notes about what is missing, no warnings on the page.
- One event is named the same everywhere: orders open (field, questions, mails, privacy notice).
- Nothing is invented: no delivery date, no battery life, no numbers of users, no quotes, no awards.
- The page says once that writing a page needs a speech service (`privacy.lines`), and never that everything stays on the device.
- Never: console, handheld, game device, names of other makers or their products, exclamation marks, emoji, superlatives.
- EN: US spelling ("color", "gray"), "email", "microSD card". FR: « vous », "carte microSD", no English word where French has one.
  ES: "tú", neutral for Spain and America, "tarjeta microSD".
- The display speaks English on every page, as the firmware does; what it says stands in the language of the page beside it or in
  its live text. Its words come from the English file.
- Placeholders are `{snake_case}`: `{company_name}`, `{company_address}`, `{company_email}` from `config.json` when the page is
  built; `{email}`, `{title}`, `{line}`, `{text}`, `{name}`, `{time}`, `{n}`, `{count}` and the like while it runs.
- Links are `[text](key)`: `links.board`, `links.case`, `links.firmware` (repositories; the last one is not used at present), `links.privacy`, `links.home`, `links.form`
  (pages of the same language), `company.email` (mail).
- `*text*` is emphasis. No HTML.
- No-break spaces stand in the files between number and unit; the build adds those between short words (`bind` in
  `src/template/parts.mjs`).

## en.json

| key | where it stands | max | EN now | notes for writers |
|---|---|---|---|---|
| `bar.wordmark` | Bar, name beside the mark | 14 | 9 | Product name; never translated. |
| `bar.homeLabel` | Bar, name of the link for screen readers | 60 | 22 |  |
| `bar.languageLabel` | Bar, name of the language links for screen readers | 20 | 8 | One word. |
| `bar.sound` | Bar, name of the loudspeaker button for screen readers | 10 | 5 | One word; the button also says whether it is pressed. |
| `bar.join` | Bar, small berry key; it appears when neither form is in view | 12 | 4 | One word. FR « S’inscrire », ES «Unirme». |
| `hero.headline` | First screen, h1; two lines on wide windows | 34 | 20 | What the thing is, in one line. |
| `hero.lead` | First screen, under the h1 | 44 | 34 | The gesture in three short sentences: hold A, speak, let go. |
| `hero.key` | First screen, words beside the page key, the twin of A | 32 | 15 | Imperative. "A" stays A. |
| `hero.keyHeld` | The same place while A is held; the seconds run behind it | 24 | 15 | Says what happens on letting go. |
| `hero.keyTap` | The same place for 2.5 s after a short tap | 24 | 14 | Says that the key must stay down. |
| `hero.note` | Small line under the page key | 48 | 33 | What becomes of the voice on this page: it is written in the browser and not sent. Must stay true for `src/js/ears/`. |
| `hero.play` | Beside the small grey key under the card, the twin of START | 12 | 4 | One word, the one sign that the card can be played with. FR « Jouer », ES «Jugar». |
| `hero.leave` | Key of the page while somebody plays | 12 | 5 | One word; the full name for the ear is `a11y.leaveGame`. |
| `hero.pause` | Its neighbor, a sign only, for screen readers | 12 | 5 | One word. |
| `hero.ears.asking` | In place of `hero.note` while the browser asks for the microphone | 76 | 40 |  |
| `hero.ears.denied` | The same place, the microphone is blocked | 76 | 59 | Where it can be allowed. |
| `hero.ears.unsupported` | The same place, no microphone or no speech files | 76 | 47 | Says that what follows is an example. |
| `hero.ears.failed` | The same place, the speech files did not load | 76 | 51 | As above. |
| `hero.slip.label` | Name of the paper slip with the visitor’s own words, for screen readers | 24 | 10 |  |
| `hero.slip.listen` | Slip, plays the recording | 14 | 6 | One word. |
| `hero.slip.clear` | Slip, takes words and recording away | 14 | 5 | One word. |
| `hero.demo[].title` | Examples of the diary: slip and live region in the language of the page, display in English | 34 | 18 | At most about 230 px in the title face of the display. |
| `hero.demo[].line` | The same examples, their text | 120 | 61 | Spoken, first person, concrete. At most three lines of the display in English. |
| `form.label` | Both forms, the word in the slot; it rises when somebody types | 24 | 13 |  |
| `form.submit` | Both forms, the wide berry key | 32 | 21 | The same event as in the FAQ, the mails and the privacy notice: orders open. |
| `form.first` | Under the field, in bold; part of the consent | 48 | 24 | The invitation: what the reader has from the list. No price: there is none yet. |
| `form.promise` | Under the field; part of the consent | 80 | 56 | What the mails are about, and that they are mails. A change needs a new `form.consentVersion` in `config.json`. |
| `form.privacy` | Under the field, link | 20 | 7 | `[text](links.privacy)`. |
| `form.thanks` | In place of the form after a sign-up | 16 | 10 | With `form.written` behind it. |
| `form.written` | The same place |  | 27 | `{email}` is the address as typed. |
| `form.again` | The same place, key that brings the empty form back | 32 | 19 |  |
| `form.honeypotLabel` | Field that only machines see | 40 | 22 |  |
| `form.states.sending` | Read aloud while the form is sent |  | 8 |  |
| `form.states.busy` | In place of the small print: too many tries |  | 67 | Says that nothing was saved. |
| `form.states.network` | The same place: no connection |  | 62 |  |
| `form.states.error` | The same place: the service failed |  | 52 | Says that nothing was saved. |
| `form.errors.missing` | In the line above the slot, no address |  | 25 | Fits one line of a phone. |
| `form.errors.invalid` | The same line, not an address |  | 39 | With an example. |
| `gesture.headline` | Gesture, h2 for screen readers | 34 | 19 | The three beats in one line. |
| `gesture.beats[]` | Gesture, the three large words beside the card | 12 | 7 | One word each, "Let go." is the longest in English. FR and ES at most nine letters. |
| `gesture.pageLabel` | Beside the finished page | 24 | 13 |  |
| `gesture.page.slot` | Finished page, pixel tag | 8 | 6 | Capitals of the pixel face. FR and ES use their own word. |
| `gesture.page.time` | Finished page, pixel tag | 8 | 7 | EN writes 8:36 PM on paper, FR and ES 20:36; the display keeps the 24 hours of the firmware. |
| `gesture.page.date` | Finished page, head | 32 | 18 |  |
| `gesture.page.meta` | Display only (English) | 20 | 13 | As the firmware writes it. |
| `gesture.page.length` | Finished page, head at the right | 14 | 4 | Length of the recording. |
| `gesture.page.title` | Finished page and display | 34 | 17 |  |
| `gesture.page.lines[]` | Finished page; the first one also on the display (English) | 100 | 69 |  |
| `gesture.page.todoLabel` | Finished page, before the box | 14 | 5 |  |
| `gesture.page.todo` | Finished page, one line with a box | 48 | 19 |  |
| `life.headline` | Life, h2 above the pictures | 34 | 19 | The line of the campaign. |
| `life.scenes[].pic` | Name of the picture file in `src/assets/img/life/` |  |  | Not a text: it ties the line to its picture. The same order in EN, FR and ES. |
| `life.scenes[].slot` | Pictures, pixel tag | 8 | 6 | As `gesture.page.slot`. |
| `life.scenes[].time` | Pictures, pixel tag | 8 | 8 | As `gesture.page.time`. |
| `life.scenes[].line` | Pictures, the page itself | 90 | 78 | First person, things and numbers, no feelings named. Two or three short sentences, written anew in every language, not translated; ZH 45 characters. |
| `life.scenes[].alt` | Pictures, alt text | 240 | 217 | What the picture shows, no claims. |
| `feel.headline` | A and B in the dark, h2 | 48 | 35 | The line of the film that plays there. In ZH, U+200B marks where the line may break. |
| `feel.label` | Name of its player for screen readers | 60 | 41 | With the title of the film. |
| `film.play` | The key on both films | 24 | 13 |  |
| `film.again` | The same key, after the end | 24 | 13 |  |
| `film.close` | Key of the dialog in which the film plays, for screen readers | 12 | 5 | One word. |
| `film.label` | Name of the player for screen readers | 60 | 25 | With the title of the film. |
| `film.pause`, `film.go` | Key that stops the pictures that move by themselves, and lets them go on; for screen readers | 24 | 5 | One word. |
| `asks.headline` | Request, h2 | 34 | 23 |  |
| `asks.text` | Request, under the h2 | 110 | 87 | Names the AI agent once and the keys that decide. |
| `asks.demo.agent` | Request on the display (English) and in its live text | 22 | 12 |  |
| `asks.demo.left` | The same, time left | 5 | 4 | Minutes and seconds. |
| `asks.demo.label` | The same, kind of request | 22 | 16 |  |
| `asks.demo.risk` | The same, level | 16 | 11 |  |
| `asks.demo.summary` | The same, the question | 60 | 48 | Two lines of the display in English. |
| `asks.demo.options[]` | The same, the two keys | 12 | 5 | Deny stands first and is chosen at the start. |
| `asks.demo.keys` | The same, line at the foot | 24 | 19 |  |
| `asks.demo.sent` | The same, after the answer |  | 11 |  |
| `asks.resultDeny` | Under the card after "Deny" |  | 24 | Two short sentences: the answer, what the agent does. |
| `asks.resultAllow` | Under the card after "Allow" |  | 30 | As above. |
| `kindred.headline` | Kindred, h2 | 34 | 8 | Name of the function; FR « Affinités. », ES «Afines.». |
| `kindred.lead` | Kindred, beside the two cards | 110 | 88 | The two agents get to know each other, as far as both people allow. |
| `kindred.facts[]` | Kindred, three lines with rules; the last one is set large | 60 | 34 | Who writes the note, who agrees, what is never passed on. |
| `kindred.noteHeading` | Kindred, head of the paper | 26 | 10 | An invented first name. |
| `kindred.note[]` | Kindred, the note itself | 48 | 37 | As a person writes about herself; four lines, the last one a request. |
| `kindred.screen.title` | Display (English) | 40 | 7 |  |
| `kindred.screen.code` | Display and live text | 40 | 4 | The same number on both cards. |
| `kindred.screen.askLea` | Display (English) | 40 | 22 |  |
| `kindred.screen.askSam` | Display (English) | 40 | 22 |  |
| `kindred.screen.keys` | Display (English) | 40 | 21 |  |
| `privacy.headline` | Privacy section, h2 | 34 | 16 |  |
| `privacy.lines[]` | Privacy section, four lines | 90 | 60 | Facts of the device, each true on its own. The third one says that writing a page needs a speech service: it must stay. |
| `inside.headline` | Open view, h2 | 34 | 23 |  |
| `inside.size` | Open view, one line under the h2 or at the foot of the picture | 60 | 44 | Width, height, depth. EN gives inches first, FR and ES millimetres only. |
| `inside.parts[]` | Names at the six parts, from the front to the back | 16 | 11 | One word, or two short ones. |
| `manual.headline` | The booklet, h2 | 34 | 24 | In wide windows it stands in a narrow column: three short lines at most. |
| `manual.pages` | Name of the pages for screen readers | 40 | 19 | What stands on the pages is in `booklet.json` (below). |
| `manual.back`, `manual.next` | The two keys under the booklet, for screen readers | 24 | 9 |  |
| `colours.headline` | The looks, h2 | 34 | 11 |  |
| `colours.names.<id>` | The looks, name under the small card; also read aloud | 14 | 10 | One word, or two short ones. The ids are fixed and shared with the live card and the service: `cream`, `obsidian`, `gauge`, `indigo`, `panel`, `sage`, `sand`, `lilac-grey`, `lemon` (`LOOKS` in `page.mjs`). |
| `faq.headline` | Questions, h2 | 34 | 10 |  |
| `faq.items[].q` | Questions | 40 | 27 | As somebody would ask it. |
| `faq.items[].a` | Questions, the answer | 130 | 69 | The answer first, then its limit. At most two sentences. |
| `foot.company` | Foot | 60 | 14 | Placeholder only. |
| `foot.address` | Foot | 120 | 17 | Placeholder only; the same in every language. |
| `foot.contact` | Foot, mail link | 24 | 11 | `[text](company.email)`. |
| `foot.links.privacy` | Foot, link | 28 | 7 |  |
| `foot.languageLabel` | Foot, name of the language links for screen readers | 20 | 8 |  |
| `foot.legal.pictures` | Foot, last lines | 200 | 127 | Says how the pictures were made: 3D renderings, people and voices from a machine. It must stay. The FCC ID and the filing number of the site stand beside it (`legal` in `config.json`). |
| `a11y.skip` | First link of the page | 30 | 15 |  |
| `a11y.leaveGame` | Name of the key `hero.leave` for screen readers | 40 | 14 |  |
| `a11y.hands.*` | Names of the parts of the card where the whole window is the card (phones): `up`, `down`, `left`, `right`, `power`, `volume`, `leave` | 40 | 16 | A, B, SELECT and START keep their names. |
| `a11y.canvas` | Name of the picture that the live card draws |  | 57 |  |
| `a11y.cardHero` | Name of the card in the first screen; says which keys of the keyboard work | 200 | 148 | Names of the keys as printed on the keyboards of the readers. |
| `a11y.cardAsks` | Name of the card with the request | 160 | 77 | As above. |
| `a11y.posters.hero` | Alt text of the still picture | 220 | 60 | What the picture shows, no claims. |
| `a11y.posters.gesture` | The same | 220 | 72 |  |
| `a11y.posters.feel` | The same | 220 | 84 |  |
| `a11y.posters.asks` | The same | 220 | 67 |  |
| `a11y.posters.kindred` | The same | 260 | 88 |  |
| `a11y.posters.privacy` | The same | 220 | 81 |  |
| `a11y.posters.inside` | The same | 220 | 82 |  |
| `a11y.posters.colours` | Description of the film of the looks | 220 | 109 |  |

`a11y.live.*`: live region of the page, read aloud: plain, short; the placeholders stay. They say what the display shows and what a key
has done, for people who do not see the card: `listening`, `listeningClick` (A is held by a click, the next click lets go), `written`,
`cancelled`; `request`, `choice`, `sent`, `kindred`, `colour`, `soundOn`, `soundOff`; `language` (the page has changed its language in place);
those that begin with `os` are the software of the card in the first screen (`src/js/os/strings.js` holds the English ones in case a key is
missing). `osWriting` and `osNothing` are also seen: they stand for a moment in the line under the page key, in place of `hero.note`.

`a11y.os.*`: the words of the display in the language of the page, for the same region: `menu`, `today`, `lea` (the friend's message, the
replies, her answers), `games` (the names of the four games, in the order of the shelf) and `say.<game>.<what>`, one or two sentences at the
beginning and the end of a game: how it is played, what came of it.

The names of the languages stand in `src/languages.mjs`, not in the copy.

## meta-en.json

| key | where it stands | max | EN now | notes for writers |
|---|---|---|---|---|
| `lang` | Language of the file | 5 | 2 | Code. |
| `locale` | og:locale | 8 | 5 | Code. |
| `siteName` | og:site_name | 20 | 9 |  |
| `title` | Title of the page | 60 | 31 | Name first, then the headline. |
| `description` | Description for search results | 160 | 84 | What the thing is and how it is used, in one sentence. |
| `ogTitle` | Title of the share card | 60 | 31 |  |
| `ogDescription` | Text of the share card | 200 | 84 |  |
| `ogImageAlt` | Alt text of the share picture |  | 83 |  |
| `privacy.title` | Title of the privacy notice | 60 | 25 |  |
| `privacy.description` | Its description | 160 | 101 |  |
| `result.title` | Title of the small pages of the list | 60 | 22 |  |
| `result.description` | Their description | 160 | 57 |  |
| `notFound.title` | Page for a wrong address, title | 60 | 25 |  |
| `notFound.headline` | The same, h1 | 32 | 13 |  |
| `notFound.text` | The same, text | 80 | 44 |  |
| `notFound.link` | The same, link | 40 | 17 |  |
| `moved.title` | Page at the former address (`build.mjs --redirect`), title | 80 | 19 |  |
| `moved.headline` | The same, h1 | 80 | 20 |  |
| `moved.text` | The same, text | 80 | 39 |  |
| `moved.link` | The same, link | 80 | 14 |  |

## privacy-en.json

| key | where it stands | max | EN now | notes for writers |
|---|---|---|---|---|
| `title` | h1 | 40 | 14 |  |
| `subtitle` | Under the h1 | 60 | 34 |  |
| `version` | Version and day | 48 | 28 | A new number and day with every material change. |
| `intro` | First paragraph | 300 | 173 |  |
| `sections[].heading` | h2 of each section | 60 | 39 |  |
| `sections[].paragraphs[]` | Paragraphs | 780 | 488 | The numbers (24 months, 3 years, 14 days ...) are those of the service (`server/core.mjs`). FR and ES say the same as EN, sentence by sentence. |
| `back` | Link back | 32 | 17 |  |
| `licences` | Link to the licences of the software and fonts in the page | 40 | 20 |  |

## mail-en.json

`booklet.json` holds what stands on the pages of the booklet, for readers who do not see them. `tools/booklet.mjs` writes it together with the pictures; the
words themselves are changed in `launch/posters/booklet/text.js`.

The mails of the service and the small pages of the list. Their keys, places and rules stand in `server/README.md`; the build reads
`pages.*` for the small pages: `title` (40 characters), `text` (300), `link` (40), and `after` where a page has a second line. Mail and
page must say the same about the event and about what the mails are.
