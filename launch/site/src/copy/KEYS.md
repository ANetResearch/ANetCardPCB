# Copy keys

One line per key of the English copy: where it stands, the longest length it may have, and notes for the French and Spanish
writers. French and Spanish are written, not translated (brief 4); the notes say what must survive.

Kept by hand, one line per key. The limits here are the writers' limits. The numbers behind the keys in `src/template/*.mjs`
are the room that the layout gives a text; they are equal or larger, and the build fails when a text needs more.
Display strings are drawn by `launch/studio/ui/screens.js`; look at their wrap on the page itself, where the display is drawn
in English on every language (`?poster` in the address draws it on the still pictures, without the live card).

## How to read the table

- **max** counts characters of the visible text: link markup `[text](key)` counts as `text`, emphasis asterisks do not count.
  `key[]` means every element of that array. **EN now** is the longest English value today.
- **Placeholders** are `{snake_case}`, filled at build or send time. Site copy uses `{company_name}`, `{company_address}`,
  `{company_email}` (from `config.json` `company.name`, `company.address`, `company.email`) and runtime values such as
  `{email}`, `{title}`, `{line}`, `{agent}`, `{risk}`, `{left}`, `{summary}`, `{choice}`, `{code}`, `{name}`, `{n}`.
  Mail copy uses the reference server's names (`server/core.mjs`, `COPY_FIELDS`): `{date}`, `{site}`, `{days}`,
  `{confirm_url}`, `{leave_url}`, `{joined_date}`, `{privacy_url}`, `{company_name}`, `{company_address}`.
- **Links** are `[text](key)` with a dotted key of `config.json`. Keys the English copy uses:
  `links.board` (ANetCardPCB repository), `links.firmware` (ANetCard repository), `links.case` (enclosure/E4 folder of
  ANetCardPCB with the STEP and STL archives), `links.licence` (CC BY-SA 4.0 deed), `links.films` (the campaign page with all films, in English), `links.privacy` (privacy page of the same
  language), `links.home` (main page of the same language), `links.form` (the form anchor on the main page) and
  `company.email` (a `mailto:` link).
- **No-break spaces** (U+00A0) bind `USD` to the amount and numbers to `×` and `mm` in en.json. FR adds its own (U+202F before ; ? !, U+00A0 before : and inside « »).
- **Emphasis**: `*text*` only. No HTML anywhere.
- **Colour ids** are fixed and shared with the server: `cream`, `two-tone`, `lilac-grey`, `smoke`.
- **Consent version**: the server stores a version id with each sign-up (`[A-Za-z0-9._-]{1,32}`). Suggested: language plus
  the first 8 hex digits of a SHA-256 of `form.consent`, so that any change of the consent text gives a new version.
- **Display strings** (marked "Drawn on the 320 x 172 display") are drawn by `launch/studio/ui/screens.js` in Inter.
  Measured widths for the English: demo titles 68 to 158 px of about 230; demo lines wrap to 3 pager lines each (the record
  page shows 3); the request summary wraps to 2 lines of the read font; buttons 44 and 47 px of 144. Average character
  widths: pager 11.4 px, title 7.9 px, read 8.4 px, ui 6.6 px, small 5.2 px.

## Tone for every language

- Plain, exact, warm, a little dry. Short sentences. "You" and "the card" are the subjects; "the agent" seldom.
- Headlines: sentence case, short, full stop. No exclamation marks, no emoji, no superlatives, no comparison with other products.
- Never: offline AI, "everything stays on the device", encrypted storage, battery life, weight, a shipping date, "secure" as a
  slogan, NFC or tapping to pay, wireless trademarks (say short-range radio), water resistance, health or wellbeing, memory aid
  for the elderly, anything for children, secret or silent recording, Game Boy, Nintendo, GBA, TF card (say microSD card),
  user numbers, quotes from users, companion, journey, seamless, revolution, unleash, second brain, capture what matters.
- A limit belongs in the same paragraph as the claim it limits. If a translation drops a limit, the sentence is wrong.
- Feelings are shown by things (bread, a blue bicycle, 3 a.m.), never named.
- EN: US spelling ("color", "gray", "license"), "email", "microSD card", curly apostrophes.

## en.json

| key | where it stands | max | EN now | notes for translators |
|---|---|---|---|---|
| `bar.wordmark` | Bar, logo text (also the alt of the logo) | 12 | 9 | Product name; never translated. |
| `bar.homeLabel` | Bar, aria-label of the logo link | 40 | 22 | Screen readers only. |
| `bar.languageLabel` | Bar, label of the EN / FR / ES switch | 14 | 8 | One word. |
| `bar.sound` | Bar, label of the sound switch | 10 | 5 | Brief: the switch is called "Sound". One word. |
| `bar.soundOn` | Bar, sound switch state | 6 | 2 | One word. |
| `bar.soundOff` | Bar, sound switch state | 6 | 3 | One word. |
| `bar.cta` | Bar, small A key label; wide screens | 28 | 23 | Same text as form.submit. FR « Prévenez-moi », ES «Avísame» are the natural forms. |
| `bar.ctaShort` | Bar, small A key label below 480 px | 12 | 7 | Shortest natural form of bar.cta. |
| `hero.headline` | Section 1, h1 | 32 | 20 | Sentence case, short, ends with a full stop. Brief-given; FR/ES write their own, do not translate word for word. |
| `hero.text` | Section 1, lead under h1; steps back while A is held, and the written line takes its place | 140 | 115 | Brief-given wording. Gesture order must stay: hold A, speak, let go. |
| `hero.keyIdle` | Section 1, label beside the A key (idle) | 12 | 6 | Imperative, two words. "A" stays A. |
| `hero.keyHeld` | Section 1, label beside the A key while held | 28 | 23 | Imperative; calm. |
| `hero.keyDone` | Section 1, label after release | 18 | 12 | Imperative. |
| `hero.keyboardHint` | Section 1, small line under the key | 48 | 33 | Lists the inputs; "Space" is the key name on the reader's keyboard (FR « Espace », ES «Espacio»). |
| `hero.tryLine` | Section 1, small line under the A key | 44 | 34 | Brief-given. Reassuring, factual. |
| `hero.exampleNote` | Section 1, small line under the written line | 48 | 16 | Honesty line: the line is an example. |
| `hero.price` | Section 1, last line of the opening | 52 | 40 | Brief-given. Always a plan, never an offer. FR « Prix prévu : 39,90 USD. » ES «Precio previsto: 39.90 USD.» |
| `hero.demo[].slot` | Section 1, pixel tag of the written line (Fusion Pixel 12) | 8 | 6 | Pixel font, capitals. FR must not keep the English word (loi Toubon): e.g. « PAGE 1 ». ES e.g. «PÁG. 1». |
| `hero.demo[].time` | Section 1, pixel tag time | 5 | 5 | 24-hour clock in all languages. |
| `hero.demo[].title` | Section 1, display header and beside the card | 22 | 18 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Title font: at most about 230 px. |
| `hero.demo[].line` | Section 1, display body and beside the card | 64 | 61 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Must wrap to at most 3 lines in the pager font (EN: all four are 3). Spoken, first person, concrete. |
| `gesture.headline` | Section 2, h2, for screen readers and the outline of the page; to the eye the three words of the beats are the headline | 32 | 19 | Sentence case, short, ends with a full stop. Three imperatives; brief-given. |
| `gesture.tag` | Section 2, state tag | 18 | 14 | State tag; must equal the matching status.tags value. |
| `gesture.beats[].title` | Section 2, one beat, set as large as a headline | 12 | 7 | One imperative with a full stop; same words as the headline. |
| `gesture.beats[].text` | Section 2, one beat, text under the word | 96 | 75 | One or two short sentences. |
| `gesture.pageLabel` | Section 2, h3 over the sheet that is left | 24 | 13 | Plain; ends with a full stop, like the three words before it. |
| `gesture.page.date` | Section 2, sheet, head: the date | 28 | 18 | Long date in the reader's format; no year. |
| `gesture.page.slot` | Section 2, sheet, head: pixel tag | 8 | 6 | As hero.demo[].slot. |
| `gesture.page.time` | Section 2, sheet, head: time in the pixel tag | 5 | 5 | 24-hour clock. |
| `gesture.page.length` | Section 2, sheet, head: length of the recording, at the right | 14 | 4 | Same length as in gesture.page.meta, in the reader's notation (EN and ES 1:48, FR 1 min 48 s). |
| `gesture.page.meta` | Section 2, display header right side (date and length) | 14 | 13 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Short date and duration. |
| `gesture.page.title` | Section 2, sheet, title (display header too) | 22 | 17 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). |
| `gesture.page.lines[]` | Section 2, sheet, two entries on the ruled lines | 96 | 69 | Spoken, first person; the display shows only the first 3 lines of both. |
| `gesture.page.todoLabel` | Section 2, sheet, after the box: label of the to-do | 10 | 5 | FR « À faire », ES «Por hacer». |
| `gesture.page.todo` | Section 2, sheet, the one to-do | 32 | 19 | Imperative, no full stop. |
| `gesture.voiceNote` | Section 2, line under the sheet | 72 | 57 | Factual. |
| `gesture.limit` | Section 2, small line under the voice note | 140 | 132 | Required limit (brief 5). Keep both halves: works today / in development. |
| `life.headline` | Section 3, h2 | 32 | 19 | Sentence case, short, ends with a full stop. Brief-given. |
| `life.lead` | Section 3, one line under h2 | 60 | 41 | Says the scenes are imagined; no product claim. |
| `life.pictureLabel` | Section 3, label inside each picture, top right | 52 | 45 | Brief-given. Legal (AI Act art. 50): keep both facts. FR uses IA. |
| `life.scenes[].slot` | Section 3, pixel tag | 8 | 6 | As hero.demo[].slot. |
| `life.scenes[].time` | Section 3, pixel tag time | 5 | 5 | 24-hour clock. |
| `life.scenes[].title` | Section 3, diary title under the picture | 28 | 21 | Task limit 28. Plain noun phrase, no full stop. |
| `life.scenes[].line` | Section 3, diary line under the picture | 120 | 105 | Task limit 120. Spoken, concrete, not poetic on purpose; feelings shown by things. Write natively; local names and places are welcome. |
| `life.scenes[].alt` | Section 3, alt of the picture | 140 | 117 | Alt text: describe what the picture shows, no claims. Check against the final picture. Adults only. |
| `film.play` | Section 3, label of the grey key that starts the film; only when the film's files are there | 48 | 25 | Says that it is a film and how long it is (48 seconds). |
| `film.statement` | Section 3, under the film, after its name (life.headline) | 110 | 62 | Legal (AI Act art. 50): generated scenes and voices, the product is a rendering. Keep all facts. FR uses IA. |
| `film.label` | Section 3, name of the player for screen readers | 90 | 25 | What it is and its name (life.headline). |
| `asks.headline` | Section 4, h2 | 32 | 23 | Sentence case, short, ends with a full stop. Brief-given. |
| `asks.lead` | Section 4, lead, large; the second sentence starts on a line of its own where there is room | 80 | 61 | Brief-given. Two short sentences; the second is the point. |
| `asks.text` | Section 4, paragraph | 430 | 385 | First the bridge from diary to agent (the card is the doorbell of the reader's personal agent), then the facts; *Deny* marks emphasis (the default choice). Keep every fact: who, what, risk, time left, Deny first, cross key, A, high risk only denied on the card, silence means no. |
| `asks.honest` | Section 4, honest line under the paragraph | 80 | 64 | Brief-given. Plain, first person plural. |
| `asks.tag` | Section 4, state tag | 18 | 11 | State tag; must equal the matching status.tags value. |
| `asks.tryHint` | Section 4, small text between the keys (below 1024 px: under them) | 72 | 54 | How to operate the demo with a keyboard; says so first. |
| `asks.touchHint` | Section 4, small line under the keys on touch screens, in place of asks.tryHint | 60 | 38 | How to operate the demo with the keys on the page. Same words for the keys as in asks.text. |
| `asks.demo.agent` | Section 4, display: name of the asking agent | 22 | 12 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Generic, no product names. |
| `asks.demo.left` | Section 4, display: time left | 5 | 4 | m:ss; not translated. |
| `asks.demo.label` | Section 4, live region and HTML twin of the display label | 22 | 16 | Firmware wording "Approval request"; the display itself draws the firmware English. |
| `asks.demo.risk` | Section 4, live region and HTML twin of the risk pill | 16 | 11 | Firmware wording "Medium risk". |
| `asks.demo.summary` | Section 4, display: the request | 60 | 48 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Must stay within 2 lines of the read font (EN: 2). A question. |
| `asks.demo.options[]` | Section 4, display: the two buttons, Deny first | 12 | 5 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Deny must stay first and selected at the start. |
| `asks.demo.keys` | Section 4, live region twin of the display key hint | 24 | 19 | Firmware wording "A Confirm · B Later". |
| `asks.demo.sent` | Section 4, display toast after A | 16 | 11 | Firmware wording "Answer sent". |
| `asks.resultDeny` | Section 4, line under the keys after Deny | 40 | 24 | Short. |
| `asks.resultAllow` | Section 4, line under the keys after Allow | 40 | 30 | Short. |
| `asks.demoNote` | Section 4, small line under the demo | 72 | 59 | Honesty line: nothing is connected. |
| `kindred.headline` | Section 5, h2 | 16 | 8 | Name of the feature with a full stop. FR « Affinités. », ES «Afines.» (brief 6). |
| `kindred.tag` | Section 5, state tag | 18 | 14 | State tag; must equal the matching status.tags value. Must be In development. |
| `kindred.lead` | Section 5, the one warm sentence | 130 | 109 | One sentence only (brief 6), with its limit inside. No souls, no "merge", no "know you better". |
| `kindred.facts[]` | Section 5, list of exact facts | 220 | 180 | Exact, plain; keep every limit. The quoted examples may be localized ("no calls after nine", "Lea doesn't eat nuts"). |
| `kindred.worksToday` | Section 5, line under the facts with a Works today tag | 64 | 54 | Brief-given fact. |
| `kindred.designLabel` | Section 5, last line of the sheet with the sample note | 28 | 23 | Marks the note as a design (brief 8). Only once in the section. |
| `kindred.noteHeading` | Section 5, head of the sheet with the sample note | 36 | 29 | The name Lea may stay or be replaced by a local first name, consistently in all Kindred keys. |
| `kindred.note[]` | Section 5, sample note lines | 44 | 37 | Written by "Lea" in first person, plain. |
| `kindred.screen.title` | Section 5, design page header on the display | 12 | 7 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). |
| `kindred.screen.code` | Section 5, design page four digits | 4 | 4 | Digits; same in all languages (7316). |
| `kindred.screen.askLea` | Section 5, design page on Lea's card | 30 | 22 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). UI font, centred. |
| `kindred.screen.askSam` | Section 5, design page on Sam's card | 30 | 22 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). UI font, centred. |
| `kindred.screen.keys` | Section 5, design page key hint | 32 | 21 | Drawn on the 320 x 172 display by screens.js; check the wrap (see the top of this file). Same pattern as the firmware hints ("A Confirm · B Later"). |
| `privacy.headline` | Section 6, h2 on the night ground | 32 | 16 | Sentence case, short, ends with a full stop. Brief-given. |
| `privacy.lead` | Section 6, lead | 72 | 57 | Three short clauses. |
| `privacy.items[].tag` | Section 6, state tag per item | 18 | 14 | State tag; must equal the matching status.tags value. |
| `privacy.items[].title` | Section 6, item title | 60 | 51 | One sentence, a fact. |
| `privacy.items[].text` | Section 6, item text | 240 | 234 | Keep every limit in the same paragraph (not encrypted; the service receives the recording; what the hub sees). Never "secure", "offline", "stays on the device". |
| `privacy.consent` | Section 6, last line | 64 | 52 | Courtesy about recording others; plain imperative. |
| `inside.headline` | Section 7, h2 | 32 | 23 | Sentence case, short, ends with a full stop. Brief-given. |
| `inside.tag` | Section 7, state tag | 18 | 8 | State tag; must equal the matching status.tags value. |
| `inside.text` | Section 7, paragraph | 260 | 180 | No brand names (never Game Boy, Nintendo, GBA), never "console" or "handheld": the text names the parts (cross key, A and B keys, rubber pads). Decimal comma in FR, point in ES. |
| `inside.open` | Section 7, line with links | 120 | 88 | Two links: [text](links.board), [text](links.licence), [text](links.case). Licence name stays "CC BY-SA 4.0". |
| `inside.limit` | Section 7, limit line | 80 | 59 | Required: designed, not built; renderings. |
| `inside.parts[].name` | Section 7, name of a layer: beside the open card (live) and in the parts list | 14 | 11 | Noun, no full stop. |
| `inside.parts[].note` | Section 7, small note in the parts list (phones: one step each; from 1024 px: six columns) | 40 | 34 | Facts only; no full stop. |
| `colours.headline` | Section 8, h2 | 24 | 12 | Sentence case, short, ends with a full stop. US spelling in EN ("colors"). |
| `colours.lead` | Section 8, lead beside h2 | 84 | 69 | Says the choice changes the card and goes with the sign-up. |
| `colours.options.cream.name` | Section 8, name on the picture; form colour line | 14 | 5 | Colour name; id "cream" is fixed. |
| `colours.options.cream.line` | Section 8, line on the picture | 48 | 21 | Plain description. |
| `colours.options.two-tone.name` | Section 8, name on the picture; form colour line | 14 | 8 | Id "two-tone" is fixed. |
| `colours.options.two-tone.line` | Section 8, line on the picture | 48 | 23 | Plain description. |
| `colours.options.lilac-grey.name` | Section 8, name on the picture; form colour line | 14 | 10 | Id "lilac-grey" is fixed; EN shows US "Lilac gray". |
| `colours.options.lilac-grey.line` | Section 8, line on the picture | 48 | 31 | Plain description. |
| `colours.options.smoke.name` | Section 8, name on the picture; form colour line | 14 | 5 | Id "smoke" is fixed. |
| `colours.options.smoke.line` | Section 8, line on the picture | 52 | 46 | Translucent shell that shows the board. |
| `colours.chosen` | Section 8, after the name of the chosen picture, screen readers only | 14 | 6 | One word; it agrees with the word for colour in the headline (FR « Choisie », ES «Elegido»). |
| `colours.note` | Section 8, small line | 48 | 33 | Not an order. |
| `status.headline` | Section 9, h2 | 32 | 13 | Sentence case, short, ends with a full stop. Brief-given. |
| `status.lead` | Section 9, lead | 64 | 50 | Three clauses matching the three groups. |
| `status.tags.worksToday` | Tag everywhere: Works today | 18 | 11 | Canonical tag text (brief 5). Every other tag key must match it. |
| `status.tags.designed` | Tag everywhere: Designed | 18 | 8 | Canonical tag text. |
| `status.tags.inDevelopment` | Tag everywhere: In development | 18 | 14 | Canonical tag text. |
| `status.tags.stillToDo` | Section 9, group heading for the third state | 18 | 11 | Brief 4.9 calls the third group "still to do". |
| `status.tagNote` | Section 9, small line under the lead | 64 | 55 | Defines "Works today" (brief 5). |
| `status.noDate` | Section 9, date column of the still-to-do group | 10 | 4 | Short. |
| `status.worksToday[].date` | Section 9, date column | 14 | 12 | Reader's date format (FR « 13 déc. 2026 », ES «13 dic 2026»). Dates are release dates; do not change them. |
| `status.worksToday[].text` | Section 9, list item | 80 | 67 | Telegraphic, factual. |
| `status.designed[].date` | Section 9, date column | 14 | 12 | As above. |
| `status.designed[].text` | Section 9, list item | 80 | 66 | Telegraphic, factual; "Not made yet" must stay. |
| `status.stillToDo[].text` | Section 9, list item | 80 | 67 | Telegraphic; say plainly what does not exist. |
| `status.stillToDo[].tag` | Section 9, small tag on an item | 18 | 14 | State tag; must equal the matching status.tags value. |
| `list.headline` | Section 10, h2 | 32 | 17 | Sentence case, short, ends with a full stop. |
| `list.promise` | Section 10, the promise under h2 | 130 | 104 | Brief-given; the last sentence is the one joke allowed here. Keep the numbers. |
| `list.free` | Section 10, small line under the A key of the form | 48 | 36 | Notice (brief 7). |
| `form.emailLabel` | Form, visible label of the field | 12 | 5 | Brief: one field "Email". FR « E-mail » or « Adresse e-mail », ES «Correo». |
| `form.colourLabel` | Form, label of the chosen colour line | 12 | 5 | One word. |
| `form.colourChange` | Form, B-style link back to section 8 | 20 | 12 | Short. |
| `form.colourNone` | Form, shown when no colour was chosen | 16 | 11 | Short. |
| `form.consent` | Form, label of the unticked box | 200 | 167 | Legal text: translate exactly, no style changes. Stored by version: any change needs a new consent version. |
| `form.submit` | Form, the A key | 28 | 23 | Same as bar.cta. |
| `form.honeypotLabel` | Form, hidden honeypot field label | 32 | 22 | Hidden from people; screen readers skip it. |
| `form.smallPrint` | Form, small print under the button | 200 | 142 | GDPR first layer: what is kept, who is responsible, where the rights are. Placeholder {company_name}; the postal address stands in the foot and on the privacy page, not here. Link [text](links.privacy). |
| `form.byMail.how` | List kept by hand (no service), in place of the fields | 170 | 126 | Shown while `config.json` has no `form.endpoint`. |
| `form.byMail.address` | the same, under the key | 90 | 58 | Link to company.email (mailto); placeholder {company_email}. |
| `form.byMail.subject`, `ask`, `colour` | the same, the ready-made mail | 300 | 45 | Plain text. {color} is filled in by `form.js`; `form.consent` follows word for word. |
| `form.byMail.smallPrint` | the same, small print | 200 | 107 | GDPR first layer, as `form.smallPrint`. |
| `form.errorsTitle` | Form, heading of the error summary | 24 | 15 | Short. |
| `form.states.sending` | Form, live status while sending | 12 | 8 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `form.states.checkMail` | Form, live status after a sign-up | 140 | 111 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {email} is the typed address. 14 = server PENDING_DAYS; change both together. |
| `form.states.closed` | Form, live status while no endpoint is configured | 64 | 52 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. Two sentences: the first stands there from the start, both after a try. Must not pretend that anything was saved (brief 8). |
| `form.states.busy` | Form, live status on HTTP 429 | 72 | 67 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. Server Retry-After is 1 or 6 hours, so no fixed time. |
| `form.states.network` | Form, live status when the request fails | 60 | 48 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `form.states.error` | Form, live status on a server error | 60 | 52 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `form.errors.emailMissing` | Form, field error | 40 | 25 | Imperative. |
| `form.errors.emailInvalid` | Form, field error | 48 | 39 | Imperative with an example address. |
| `form.errors.consentMissing` | Form, box error | 48 | 37 | Imperative; US "check the box", FR « cochez la case ». |
| `faq.headline` | Section 11, h2 | 24 | 10 | Sentence case, short, ends with a full stop. |
| `faq.items[].q` | Section 11, question | 50 | 39 | Asked the way a sceptic asks (brief 4.11). Short. |
| `faq.items[].a` | Section 11, answer | 330 | 289 | Plain answer first, then the limit. Links [text](links.board) and [text](links.firmware) in "Who are you?". "and is not trying to" is a dry aside; keep it dry or drop it. "Who are you?" points to the name and the address at the foot of the page. |
| `foot.closing` | Section 12, centred closing line above the foot | 48 | 38 | The only centred text (brief 3). Dry, warm; a local equivalent is welcome. |
| `foot.company` | Foot, company line | 60 | 32 | Placeholder only. |
| `foot.address` | Foot, postal address under the company line | 120 | 87 | Placeholder only. The same string in every language; it breaks after a comma only. The line is left out while the address in config.json is a placeholder. |
| `foot.contact` | Foot, mail link | 24 | 11 | Link to company.email (mailto). |
| `foot.links.board` | Foot, link | 32 | 21 | Link text with [text](links.board). |
| `foot.links.firmware` | Foot, link | 32 | 18 | Link text with [text](links.firmware). |
| `foot.links.films` | Foot, link | 32 | 9 | Link text with [text](links.films). The page of the films is in English: FR and ES say so in brackets behind the link. |
| `foot.links.privacy` | Foot, link | 32 | 14 | Link text with [text](links.privacy). |
| `foot.languageLabel` | Foot, label of the language links | 14 | 8 | One word. |
| `foot.notices.fcc` | Foot and beside the form | 220 | 217 | Exact FCC wording; FR and ES keep this English text unchanged and add their translation under a second key foot.notices.fccTranslation (fr/es only). |
| `foot.notices.renders` | Foot | 180 | 139 | Legal text: translate exactly, no style changes. Brief 7 wording. |
| `foot.notices.ai` | Foot | 110 | 87 | Legal text: translate exactly, no style changes. Brief 7 wording. FR IA. |
| `foot.notices.free` | Foot | 60 | 45 | Legal text: translate exactly, no style changes. |
| `foot.notices.age` | Foot | 60 | 40 | Legal text: translate exactly, no style changes. 16 years (brief 7). |
| `foot.notices.noTracking` | Foot | 130 | 100 | Brief 7 list: cookies, trackers, third-party fonts, scripts, analytics, video, captcha. |
| `foot.notices.radioEu` | Foot (optional, not in brief 7) | 240 | 212 | Legal text: translate exactly, no style changes. Voluntary notice on EU and UK radio rules; not required on the page. |
| `foot.copyright` | Foot | 60 | 21 | Placeholder only. |
| `a11y.skip` | Skip link, first focusable element | 24 | 15 | Standard wording. |
| `a11y.languages.en` | Language switch, full name in its own language | 10 | 7 | Always "English", whatever the page language. |
| `a11y.languages.fr` | Language switch, full name in its own language | 10 | 8 | Always "Français". |
| `a11y.languages.es` | Language switch, full name in its own language | 10 | 7 | Always "Español". |
| `a11y.soundSwitch` | Sound switch, description (aria-describedby) | 64 | 48 | Plain. |
| `a11y.canvas` | Canvas, aria-label | 72 | 57 | Says the display text is given as text. |
| `a11y.cardFocus` | Card, aria-label when it has focus | 110 | 89 | Key names as printed on the reader's keyboard. |
| `a11y.external` | Suffix of links to GitHub, screen readers only | 16 | 11 | Short. |
| `a11y.noWebgl` | Small line under the price when WebGL is missing | 60 | 44 | Plain, no blame. |
| `a11y.noJs` | Small line under the price without JavaScript (noscript) | 72 | 63 | Plain. |
| `a11y.live.listening` | Live region, A held | 48 | 35 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.written` | Live region, after release | 120 | 39 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {title}, {line} from hero.demo. |
| `a11y.live.cancelled` | Live region, B while A is held | 40 | 31 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.beat` | Live region, section 2 step reached | 32 | 22 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {n} number, {title} beat title. |
| `a11y.live.displayTalk` | Live region, display shows the talk page | 48 | 34 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.displayPage` | Live region, display shows a page | 60 | 17 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {title} page title. |
| `a11y.live.request` | Live region, request shown | 160 | 64 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {agent} {risk} {left} {summary} {choice} from asks.demo. |
| `a11y.live.choice` | Live region, cross key moved | 30 | 19 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.sent` | Live region, A pressed on the request | 36 | 22 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.kindred` | Live region, Kindred scene reached | 100 | 79 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {code} = 7316. |
| `a11y.live.colour` | Live region, colour chosen | 30 | 14 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. {name} from colours.options. |
| `a11y.live.soundOn` | Live region, sound switched on | 16 | 9 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.live.soundOff` | Live region, sound switched off | 16 | 10 | Live region (aria-live polite): read aloud, so plain and short; placeholders stay. |
| `a11y.posters.hero` | Alt of the hero poster | 100 | 71 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.gesture` | Alt of the section 2 poster | 100 | 70 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.asks` | Alt of the section 4 poster | 100 | 67 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.kindred` | Alt of the section 5 poster | 110 | 88 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.privacy` | Alt of the section 6 poster | 110 | 81 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.inside` | Alt of the section 7 poster | 110 | 82 | Alt text: describe what the picture shows, no claims. Check against the final picture. |
| `a11y.posters.colours` | Description of the four pictures of section 8, screen readers only | 100 | 63 | Alt text: describe what the picture shows, no claims. Check against the final picture. |

## privacy-en.json

| key | where it stands | max | EN now | notes for translators |
|---|---|---|---|---|
| `title` | Privacy page, h1 | 32 | 14 | Sentence case, short, no full stop. |
| `subtitle` | Privacy page, line under h1 | 60 | 34 | Plain. |
| `version` | Privacy page, version line | 48 | 28 | Bump with every material change; date in the reader's format. |
| `intro` | Privacy page, first paragraph | 200 | 132 | Formal, plain. |
| `sections[].heading` | Privacy page, h2 per section | 40 | 28 | No full stop. |
| `sections[].paragraphs[]` | Privacy page, paragraphs | 320 | 291 | Legal text: translate exactly, no style changes. Placeholders {company_name}, {company_address}, {company_email}. Numbers (14 days, 2 days, 30 days, 24 months, 3 years) must match the server and the owner's decision. |
| `sections[].byMail` | Privacy page, first paragraph of the section on the list | 700 | 392 | Legal text. Shown only while the list is kept by hand. |
| `sections[].insteadByMail` | Privacy page, takes the place of the first paragraph (sections on recipients and on other countries) | 700 | 366 | Legal text. Shown only while the list is kept by hand. It names who really delivers the page and runs the mailbox: change it with the host. |
| `back` | Privacy page, link back | 32 | 17 | Link [text](links.home). |
| `licences` | Privacy page, last line: link to `licenses.txt`, the licences of three.js, the fonts and the other parts in the page | 40 | 20 | Quiet, no full stop. US spelling in EN ("licenses"). |

## mail-en.json

| key | where it stands | max | EN now | notes for translators |
|---|---|---|---|---|
| `lang` | Server: language code | 2 | 2 | Code, not text. |
| `confirm.subject` | Confirmation mail, subject | 78 | 43 | One line (server limit 120). No promotion in this mail. |
| `confirm.body` | Confirmation mail, plain-text body | 900 | 452 | Plain text, \n line breaks. Server placeholders: {date} {site} {days} {confirm_url} {leave_url} {company_name} {company_address} {privacy_url}; the last four but one are required. No promotion (German case law), no pictures. |
| `welcome.subject` | Welcome mail after confirmation, subject | 78 | 29 | One line. Not sent by the reference server yet. |
| `welcome.body` | Welcome mail, plain-text body | 900 | 380 | Plain text. Placeholders {leave_url} {company_name} {company_address} {joined_date} {privacy_url}. |
| `footer` | Footer of every later mail | 500 | 227 | Plain text. Server placeholders {joined_date} {leave_url} {company_name} {company_address} {privacy_url} {site}; first-but-one three required. |
| `left` | One-click unsubscribe answer (plain text, RFC 8058 POST) | 120 | 64 | One or two sentences, no placeholders. |
| `pages.check-mail.title` | Result page /list/check-mail/, h1 | 40 | 12 | Sentence case, short, ends with a full stop. |
| `pages.check-mail.text` | Result page, text | 200 | 155 | Never confirms whether an address exists. 14 = PENDING_DAYS. |
| `pages.check-mail.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.confirmed.title` | Result page /list/confirmed/, h1 | 40 | 10 | Sentence case, short, ends with a full stop. |
| `pages.confirmed.text` | Result page, text | 200 | 134 | Repeats the promise. |
| `pages.confirmed.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.left.title` | Result page /list/left/ (the unsubscribe page), h1 | 40 | 21 | Sentence case, short, ends with a full stop. |
| `pages.left.text` | Result page, text | 220 | 191 | 3 years = server RETAIN_PROOF_DAYS 1095. |
| `pages.left.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.link-expired.title` | Result page /list/link-expired/, h1 | 40 | 26 | Sentence case, short, ends with a full stop. |
| `pages.link-expired.text` | Result page, text | 200 | 132 | Placeholder {company_email}. 14 = PENDING_DAYS. |
| `pages.link-expired.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.invalid.title` | Result page /list/invalid/, h1 | 48 | 36 | Sentence case, short, ends with a full stop. |
| `pages.invalid.text` | Result page, text | 160 | 71 | Plain. |
| `pages.invalid.link` | Result page, link to the form | 40 | 16 | [text](links.form). |
| `pages.busy.title` | Result page /list/busy/, h1 | 40 | 15 | Sentence case, short, ends with a full stop. |
| `pages.busy.text` | Result page, text | 160 | 81 | Server Retry-After is 1 or 6 hours, so no fixed time. |
| `pages.busy.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.error.title` | Result page /list/error/, h1 | 48 | 33 | Sentence case, short, ends with a full stop. |
| `pages.error.text` | Result page, text | 160 | 42 | Plain. |
| `pages.error.link` | Result page, link | 40 | 17 | [text](links.home). |
| `pages.closed.title` | Result page when no endpoint is configured (no-JS form), h1 | 40 | 25 | Sentence case, short, ends with a full stop. |
| `pages.closed.text` | Result page, text | 120 | 39 | Must not pretend anything was saved. |
| `pages.closed.link` | Result page, link | 40 | 17 | [text](links.home). |

## meta-en.json

| key | where it stands | max | EN now | notes for translators |
|---|---|---|---|---|
| `lang` | html lang, hreflang | 5 | 2 | Code, not text. |
| `locale` | og:locale | 5 | 5 | Code, not text (fr_FR, es_419 or es_ES). |
| `siteName` | og:site_name | 20 | 9 | Product name. |
| `title` | <title> of the main page | 60 | 30 | Search result title; at most 60. |
| `description` | meta description | 160 | 131 | Search snippet; at most 160. Keep "Planned price" and "In development". |
| `ogTitle` | og:title | 60 | 30 | Share card title. |
| `ogDescription` | og:description | 160 | 113 | Share card text; keep the state and the plan wording. |
| `ogImageAlt` | og:image:alt | 120 | 71 | Alt text: describe what the picture shows, no claims. Check against the final picture. Says it is a rendering. |
| `privacy.title` | <title> of the privacy page | 60 | 38 | Plain. |
| `privacy.description` | meta description of the privacy page | 160 | 101 | Plain. |
| `result.title` | <title> of the result pages | 60 | 22 | Plain. |
| `result.description` | meta description of the result pages | 160 | 57 | Plain; these pages are noindex. |
| `notFound.title` | <title> of 404.html | 60 | 25 | Plain. |
| `notFound.headline` | 404.html, h1 | 32 | 13 | Sentence case, short, ends with a full stop. |
| `notFound.text` | 404.html, text | 80 | 44 | Plain. |
| `notFound.link` | 404.html, link | 40 | 17 | [text](links.home). |
