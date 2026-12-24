# ANet Card: launch and content placement plan

Version 2026-12-24, second edition · Covers D-21 to D+90, then rolls monthly

`brief/facts.md` decides what may be said and `brief/direction.md` how it is said; where either disagrees with this plan, the
fact sheet wins. Every scheduled item is in `plan/calendar.json`; items that may only run after the waiting list opens, after a
working sample, at the Kickstarter launch or after certification are in `plan/gated.json`; money is in `plan/budget.json`; link
rules are in `plan/utm.json`. `plan/make.py` writes all four files and the generated tables of this document; `plan/check.py`
checks them. Every external figure carries its source and date. A number without a source is marked as an assumption,
together with the way it will be tested.

This document is complete in English. The Chinese plan (`plan.zh.md`) covers the same ground and was written separately.

---

## 0. The plan on one page

**Goal.** Before the first fourth-generation unit exists, gather people who have chosen to keep hearing from us, and earn
their trust with every sentence we publish. When the sample arrives, the size of that group, not a feeling, sets the
Kickstarter goal and the route in China.

**Strategy in one sentence.** Lead with a life, prove it with the board, invite people to make a card of their own, and
label every claim with the state it is in.

**Dates.** We propose D = Monday 18 January 2027, so seeding starts on Monday 28 December 2026 (D-21). The Spring Festival
holiday in China runs from 5 to 13 February 2027, that is D+18 to D+26; 31 January and 14 February are working Sundays (State
Council notice of 5 November 2026, <https://www.gov.cn/zhengce/content/202611/content_7085101.htm>). The echo phase therefore
covers the weeks in which people travel home to their parents, which is what the film "Save" is about. The owner may move D; every
day in the calendar is relative.

**Team.** Three people. A, the owner: product and engineering, final sign-off, writes every post for developer communities in
person. B: Chinese content and community. C: international content and measurement. Section 6.5 describes the two-person
version. Section 6.4 estimates everyone's hours from the calendar; A's campaign hours come out of the work on the sample, and
the plan says so (section 16).

**Before anything is posted.** Every page we link must agree with the fact sheet. On 24 December the board website, both READMEs, the
documentation and the enclosure artwork were checked; pictures and phrases that disagreed were corrected on the same day, and the
campaign page and a preview of the landing page go live with this release. One phrase in the firmware repository is still open.
Section 2.4 lists every finding and its state. No post links these pages until C has re-checked them on Monday 28 December.

**Gates.** Now: story films, life cards, the open board, real footage of the previous-generation V3 board, the instruction
booklet, posters, and the international landing page, the only place where a planned price appears. Once the privacy notice
is final and the form works end to end: the waiting list. After the first working sample: "hands-on", real photos, creator
loans, Kickstarter. After certification: price and sale in China, delivery dates.

**Who we speak to.** Three groups: grown children who want to keep their parents' voices, and the parents themselves; parents who
watch a child grow; and developers who let agents work for them. Children take part through their parents only: one sentence said
together, one card made together. We do not advertise to children (section 3, decision D8).

**Money.** Three frames: CNY 0, CNY 8,000 and CNY 40,000 (section 10). The price is still at the planning stage,
so paid media is used to learn which story and which opening hold people, not to buy addresses.

**What has to be settled before the start** is listed in section 18.

---

## 1. Goal and strategy

### 1.1 Goals by stage

| Stage | Goal | Measured by |
|---|---|---|
| Seeding and premiere (D-21 to D+30) | An honest first impression; each audience finds its own film; people actually make life cards | New follows per platform; plays and completion of "Save"; life cards posted by others; GitHub stars and watchers; confirmed waiting-list addresses once the list is open |
| Monthly rhythm (from D+31 until the sample) | People stay; one truthful status a month | Unsubscribes after each monthly letter; average view duration of the dev logs |
| After the sample | Trust earned with a real unit; a Kickstarter goal decided on evidence | Independent creator reviews; Kickstarter pre-launch followers; the go/no-go formula (section 11.4) |

### 1.2 Why this order

The sentence has three steps.

**The story first.** "Save" makes people stop. It sells nothing; it tells of a song that took thirty-eight years to finish.

**Then the evidence.** Developers and people who grew up with those buttons will ask whether any of it is real. The answer is
a published board and a screen recording of real hardware, not more adjectives.

**Then participation.** A life card needs no product and can be made today. It puts the gesture of saving into people's lives
before the card exists, so that when it does, they already know what it is for.

"Label every claim with the state it is in" is the floor under the whole plan. The fact sheet sorts every item into works
today, designed, to be measured, and not to be claimed, and every public piece carries that state. Two launches show why.
Humane's launch film showed wrong answers and had to be re-edited (<https://futurism.com/the-byte/ai-pin-mistakes-launch-video>). Rabbit sold 10,000 R1 units in its first 24 hours; eight
months later the founder said at least 5,000 people used it daily, against about 100,000 sold (<https://9to5google.com/2024/09/26/rabbit-5000-people-use-the-r1-daily/>, 2024-09-26). Overstatement buys the first day and
costs every day after it.

---

## 2. Where we stand, and the gates

### 2.1 Today

- Works today: firmware 0.6.2 on the previous-generation V3 board (ESP32-C6). Approvals, recording and sealed messages between
  cards can be demonstrated.
- Designed: board R29 and enclosure E4 of the fourth generation. No sample exists; every fourth-generation picture is a
  rendering.
- Missing: radio and safety certification; a price in China; any launch or delivery date.
- International: a landing page with a waiting list and a planned price, written as a plan and shown only on that page. The
  form opens only when the privacy notice is final in every language and confirmed by counsel, because that notice names the
  data controller and its EU and UK representatives (GDPR and UK GDPR, Art. 13 and 27).

### 2.2 The gates

| Gate | Conditions (all of them) | Signs | What it unlocks |
|---|---|---|---|
| G0, now | Destinations audited (section 2.4) | A; C re-checks | Story films (AI label from the first frame, render notice at the end); life cards; the open board and its files; real photos and recordings of the V3 board, called "the previous-generation board"; booklet; posters; the landing page with its form closed |
| E, waiting list | Privacy notice final in each language with controller details and EU and UK representatives (counsel); form endpoint live; double opt-in tested end to end; FCC notice beside the form | A and counsel | "Join the waiting list"; the monthly letter |
| G1, first working sample | One R29 + E4 unit passes a check against the fact sheet item by item; real photos and video exist | A | "Hands-on", "real photos"; creator loans; paid creator work (creators must have used the unit); Kickstarter submission and pre-launch page |
| G1+, packaging | A retail packaging sample exists | A | "Unboxing" |
| K, Kickstarter | G1 and E; campaign page, reward terms and refund terms approved by A and counsel; FCC conditional-sale disclosure (47 CFR 2.803(d)(2)(i)); the go/no-go formula passes | A and counsel | Campaign launch; reward tiers; the second promised mail, "it can be backed now" |
| G2, certification | China: SRRC type approval (and CCC where it applies, to be confirmed by a certification body); US: FCC grant; EU: Declaration of Conformity | A and test lab | Price, sales channel and delivery time in China; dropping the FCC notice where authorised; CE only after the Declaration; the Bluetooth word mark only after SIG qualification |

Bases: Kickstarter requires hardware projects to "show working prototypes" and states "We do not allow photorealistic
renderings" (<https://help.kickstarter.com/en-us/articles/16236428>, updated 2026-08-06). Chinese radio rules forbid sale
before type approval (Radio Regulations Art. 44 and 48; MIIT Order 57). Presenting a prototype as a product
on sale can be false advertising under Art. 28 of the PRC Advertising Law.

### 2.3 Words by gate

| Wording | G0 | G1 | G2 |
|---|---|---|---|
| Real photos, hands-on | No (V3: "photos of our previous-generation board") | Yes | Yes |
| Unboxing | No | With a packaging sample | Yes |
| Price | Not in China; abroad only on the landing page, as a planned price; posts and replies do not write the number | Same | Price in China once decided |
| Pre-order, launch price, limited, countdown | No | No (except on the campaign page at K) | With a real sales channel |
| Dates | Film premieres and things already done only | Same | Delivery dates with a basis |
| CE, FCC, CCC, CMIIT marks | No | No | With certificates |

### 2.4 Destinations: audit and deployment

Every post sends people somewhere. A Hacker News or V2EX reader goes through our own site within minutes, and one line there
that contradicts the post outweighs everything the post says. So the destinations are checked before the first post, and the
check is a condition of G0.

Findings of 24 December 2026, checked by opening every page and file, and corrected on the same day:

| Destination | Finding | State |
|---|---|---|
| Board website, <https://anetresearch.github.io/ANetCardPCB/> | The specification picture, the pictures of the looks and the artwork carried an older line of lettering; two phrases in the description and the headline disagreed with the fact sheet; no render or authorisation notice | Fixed: the lettering is "PERSONAL AGENT TERMINAL" everywhere, all pictures are rendered again, the footer carries the render, authorisation and trademark notices |
| `docs/topics/enclosure.rst`, `tools/site/build_site.py` | The sources of inspiration of two looks named products of others | Fixed: described in our own words |
| `README.md`, `README.zh-CN.md` | Game Boy Advance and GBA SP were named without the non-affiliation line; no render notice, no FCC notice | Fixed: one paragraph at the top states all three |
| Enclosure artwork (`enclosure/E4/`) | The front of the styles "panel" and "cockpit" and the common back carried the older line | Fixed: artwork files and archive generated again |
| Back renders | The back shows a wave symbol beside the cross light | Always: no text may present it as tap-to-connect; NFC tapping is not available (fact sheet) |
| Firmware repository, <https://github.com/ANetResearch/ANetCard> | `docs/architecture.rst` line 36 uses the Chinese word for a games console when it describes another firmware branch of the previous board; the README states that the licence of new code is undecided, which agrees with the fact sheet | Open: A, Mon 28 Dec |
| Campaign page with the card maker, `/launch/` | Did not exist before 24 December | Live with this release, anchor `#cards` |
| Landing page, `/card/en/` | Did not exist before 24 December | Preview live with this release, closed to search engines; the form stays closed until gate E and the page says so in plain words (`site/BRIEF.md` 8) |

Whoever changes one of these pages later runs this search first; hits in `original/` and `launch/` are quotations or the rule itself:

```
grep -rIn -E "掌机|游戏机|游戏系统|game system|handheld" --exclude-dir=original --exclude-dir=launch --exclude-dir=.git .
```

On Monday 28 December C opens every destination, keeps a screenshot and ticks "destinations audited" in the archive sheet. From
then on C checks daily that `/launch/` and `/card/en/` return HTTP 200 and that the anchor works.

Fallbacks, written into the affected calendar rows: if the card maker cannot be opened, the life-card posts give no address and
say "the card maker opens on [date]"; if the landing page cannot be opened, the English items that would link it carry no link.

---

## 3. Audiences

| Audience | Insight | What we say | Where | Proof |
|---|---|---|---|---|
| Developers who run AI agents | Agents can do things; they should not decide for us. A request at 2 a.m. is the one most likely to be waved through | It asks before it acts. Look, choose, press A. The board files are public | Hacker News, Hackaday, Reddit, X, GitHub, YouTube, LinkedIn | Real V3 footage; "Deny" selected by default, high risk can only be denied on the card, an expired request counts as denied (works today); CC BY-SA 4.0 board files |
| People who keep notes and diaries | A voice says more than a typed line, but phone recordings disappear into a feed | A diary you talk to. "Hold A, say what happened, let go" is the owner's line for the landing page: holding A sends speech to the service that writes the line. Recording to the card works today (tap A, then hold it); understanding English speech is in development | Landing page, Instagram, YouTube | Recordings as ordinary WAV files on a microSD card you can take out (works today); in the same paragraph, which service understands speech and that English is in development |
| Adults who grew up with those buttons | Nothing they own today feels like the keys of their childhood | Some things deserve a real button | X, Instagram, YouTube | Body designed around original Game Boy Advance parts (designed; with the trademark line; no promise for production units); paid media never names a third-party mark |
| Grown children of older parents | The stories are told less completely every year | Save it while it is being told | Instagram, TikTok, YouTube | Organic films; never health, care or memory claims |
| Chinese parents of young children (addressed as parents) | A child's first times pass in a moment; the phone holds many videos, few of them told to a grandmother | 第一次，只有一次 ("First times happen once"): a voice message to Grandma; the recording stays on your own card | Xiaohongshu, WeChat Channels, WeChat articles | "First Times"; the booklet; WAV files on the TF card (works today) |
| Grown children of older parents in China | By the time they want to record their parents' stories, the stories are no longer told in full; they fear their parents will find it a bother | 您慢慢讲 ("Take your time"): a real key, hold to talk, let go | Channels, WeChat articles, Xiaohongshu, Douyin | "Take Your Time"; "Twelve questions to ask your parents"; hold A to talk (works today) |
| Older people in China, through their children | Afraid of fuss, small type and pressing the wrong thing | One key: hold it, speak, let go | Channels, forwarded by their children into family chats | The scene films "Hold, Speak" and "Say When You Get There"; no hint of medical, care, wandering or memory benefits |
| Chinese developers | Same as abroad | 看清，选好，按 A ("Look, choose, press A"); the board files are public | Bilibili, Zhihu, Jike, V2EX | Real V3 footage; the approval rules |
| People in China nostalgic for the keys | Same as abroad | 有些事，值得一颗真正的按键 | Xiaohongshu, Douyin, Bilibili | Part origin with the trademark line; never 掌机 |

Three rules come with these audiences.

**One rule for children, in every region.** We never address children; every piece speaks to adults. Organic posts may show
children in family scenes, as the films do, but never a child recommending the card. In paid placements in China no child
under ten holds, uses or recommends the card (Advertising Law Art. 38 bars endorsers under ten; we apply it to any child who
handles the card, which is stricter than the article). Every paid placement abroad, and the landing page it leads to, shows
adults only: no child appears at all, real or generated (`site/BRIEF.md` sections 3 and 5). Game pads
and other console cues stay out of all paid material in both regions. Section 15 applies this rule film by film.

**Older people are told what to do, never what it does for them.** "Hold to talk, let go." No claims about care, safety,
wandering or memory.

**Words.** The international page calls the card "a diary you talk to" and its memory card a microSD card. "TF card" is Chinese
usage and stays in Chinese material.

---

## 4. Message house

| Level | Content |
|---|---|
| Roof | **You can't reload a life. You can save it.** (人生没有读档，但可以存档。) |
| Call | Press A. Save this moment. |
| Pillar 1: you press it | Lines: "Some things deserve a real button." "Press A to continue." "It asks before it acts."<br>Proof: requests start on "Deny"; the D-pad chooses, A confirms; the card approves at most medium risk, high risk can only be denied there; an expired request counts as denied (works today). The body is designed around original Game Boy Advance and Game Boy Advance SP key parts (designed; trademark line in the same piece; no promise for production units). |
| Pillar 2: your voice is a file you hold | Lines: "A diary you talk to." "Keeps your voice on a memory card you can take out."<br>Proof: WAV files on the microSD card, readable on any computer; the card can open its own Wi-Fi hotspot so that a phone browser can play, download and delete recordings without the internet (firmware 0.6.2, works today).<br>Limits, always in the same paragraph: speech in English is still in development. Questions asked while holding A go to ANet Local on a Mac in the same network, or to a MiniMax developer key that the user configures (MiniMax is a service in mainland China); transcripts and summaries of recordings need the key; there is no hosted service. When you hold A to ask or to send a voice message, the audio goes to that service as you speak, or sealed to your contact. With a key configured, recordings on the card are uploaded in the background for transcription; there is no store-only switch yet; recordings and the key are not encrypted on the card. |
| Pillar 3: care, all the way in | Line: "Care, all the way in."<br>Proof: board files under CC BY-SA 4.0, tools under Apache-2.0; enclosure as STEP and STL; four-layer board, gold pads, four screws (designed). The licence of new firmware code is undecided, so the firmware is never called open source. |
| Foundation | Every claim tagged Works today / Designed / In development; renders and generated pictures labelled separately; no price outside the landing page; no launch or delivery date. |
| Audience lines | Parents: First times happen once. Grown children: Take your time. Developers: Press A to continue. |
| Planned, page only | "Kindred", the owner's idea of two cards meeting, appears only on the landing page with the tag "In development"; adding friends in person with four digits is what works today. |
| Never | Handheld, console, game device; offline AI, everything stays on the device, encrypted storage; "remembers you", "learns you"; NFC tap; battery life, capacity, standby, charging time; weight unless marked as an estimate; licensed by, partnered with or endorsed by Nintendo; plays games; best, first, only and other superlatives; secret or discreet recording. |

Recording with the screen off works today (the screen stays dark), and it is the feature most easily read as covert recording.
We never feature it. Wherever recording appears, the text says to tell people before recording them.

---

## 5. Phases

### 5.1 Seeding: D-21 to D-1 (28 December to 17 January)

One detail per post. Developers get real footage first, then people who remember the keys get the keys, then everyone gets
the feeling. The key visual, "The half-sung song", is held back for premiere day.

- Week 1 (28 Dec to 3 Jan, with New Year): the destination audit on Monday morning, then the founder letter on WeChat; a thread
  on how the board was drawn; the owner's LinkedIn note that no photograph exists yet; GitHub Discussions open; **on 31 December
  the life cards begin with "Save 2026?"** The end of a year is a moment when people want to save anyway, and the gesture needs
  no product.
- Week 2 (4 to 10 Jan): dev log 01, the evidence at the centre of the plan, on Bilibili and YouTube; the Hackaday.io project
  page; the key film; a design-review request on Reddit; the instruction booklet on Xiaohongshu.
- Week 3 (11 to 17 Jan): Hackaday log 2; the exploded-view film; the r/esp32 showcase; the door frame; the premiere teaser,
  which names the premiere time of a film and no product date.

### 5.2 Premiere: D, Monday 18 January

"Save" premieres everywhere. In China: the WeChat article at 07:30 Beijing time, Bilibili and Channels at 12:00, Weibo at
12:30, Douyin at 19:00, Xiaohongshu at 20:00. Abroad: X at 09:00 ET (22:00 in Beijing), YouTube at 10:00 ET, the key visual
on Instagram at 12:00 ET.

Rota on D: B covers Chinese replies from 08:00 to 23:00, A relieves 14:00 to 17:00; C answers international replies from 21:00
Beijing time until 09:00 and rests the next morning; A takes every technical, privacy or legal question. No developer
community post goes out on D.

Rota on D+1: Show HN at 08:00 Pacific is 00:00 in Beijing on Wednesday. A answers in person from 00:00 to 04:00 and is off duty
until 12:00; B collects A's Chinese escalations that morning and holds them until A is back, unless they concern privacy or a
security report.

### 5.3 Echo: D+1 to D+30 (19 January to 17 February)

| Days | Dates | International focus | Chinese focus |
|---|---|---|---|
| D+1 to D+7 | 19-25 Jan | Developers: Show HN (D+1), how the film was made (D+1), Hackaday tip (D+2), "2 a.m." on X, Instagram and YouTube; "Save" as a Short; "Did you save it?" on TikTok | Developers: the press note (D+1), "2 a.m." on Douyin and Bilibili, two Jike posts, Zhihu on the open board (D+4); "Take your time" begins (D+5) |
| D+8 to D+14 | 26 Jan-1 Feb | "Some things deserve a real button" thread and r/ClaudeAI (D+8); press kit and five personal notes, LinkedIn (D+9); "Take your time"; the recipe carousel; dev log 02 (D+13) | Older people and their children: "Take your time", "Hold, Speak", "Twelve questions to ask your parents" (D+11), "Recording Dad" (D+12); 31 January is a working Sunday |
| D+15 to D+21 | 2-8 Feb | "What it does not do (yet)" and r/cyberdeck (D+15); "First Times" on X and Instagram; a plain note that the team is away for the New Year (D+18); "Take your time" on YouTube | Homecoming: "First Times", "No tiptoes", "Say when you get there" (D+16, travel week), New Year's Eve (D+18, scheduled for 17:00) |
| D+22 to D+27 | 9-14 Feb | Light posts: a life card, the "First Times" Reel | Holiday tail; replies on a rota; 14 February is a working Sunday |
| D+28 to D+30 | 15-17 Feb | Hackaday log 3; the first monthly letter, X thread and GitHub status | V2EX question on a store-only switch; dev log 03 (D+29); first monthly status |

During the holiday (5 to 13 February) everything is scheduled in advance with each platform's own scheduler (checked in week
1), B checks comments at 10:00 and 21:00 for thirty minutes, and A is on call only for privacy, security and legal matters. On
D+18 X carries a plain note: the team is with family until 14 February and replies will be slower.

### 5.4 Monthly rhythm, from D+31

| Each month | What | Where | Who |
|---|---|---|---|
| 1 | Status: what was done, what was not, any correction of the past month | Email, X thread, GitHub Discussions; WeChat article and Weibo in Chinese | A writes; B and C post |
| 1 | Dev log | Bilibili; YouTube with English subtitles | A films, B edits, C subtitles |
| 4 | Life-card prompts | Instagram; Xiaohongshu | C; B |
| 2-3 | A repost of an existing film with exactly one variable changed (cover, title or opening caption) | TikTok; Douyin, Channels, Kuaishou | C; B |
| 1 | Project log | Hackaday.io | A |
| Every two months | A long Zhihu answer or article | Zhihu | B drafts, A approves |

The day the first sample passes its check is anchor S, and the S sequence in `plan/gated.json` starts.

---

## 6. Channels

### 6.1 International channels

Best times: Buffer's 2026 analysis (<https://buffer.com/resources/best-time-to-post-social-media>, published 2026-03-25) gives
these slots in the audience's local time, based on posts of Buffer's own users; other vendors disagree (Later puts the best
Instagram time at 5 a.m.), so they are starting points, tested as in section 6.3. The calendar alternates the Buffer slot with
one second slot per channel. Where no source exists the cell says "assumption". "First three posts" are ids of the copy library.

| Channel (key) | Why this channel | Format | Length | Frequency (D-21 to D+30) | Best time (basis) | First three posts |
|---|---|---|---|---|---|---|
| X (`x`) | Build in public with developers; the only place where a long thread is natural | 16:9 or 1:1 video, 1920 x 1080 for the web composer; SRT captions; links in a reply | Threads of 2-9 posts; video 6-60 s | 3 a week | Tue 09:00; Wednesday the best day (Buffer 2026); second slot 12:00 | `en-x-03` how the board was drawn; `en-x-11` Save 2026?; `en-x-12` It asks. You decide. |
| YouTube (`youtube`) and Shorts (`shorts`) | The home of the films and of the dev logs; search lasts | 16:9 master; Shorts 9:16; thumbnails 3840 x 2160; SRT in English and Chinese | Dev logs 3-6 min; films 6-60 s | 1-2 a week | Long form Sun 10:00, second slot Mon 10:00; Shorts Fri 16:00 (Buffer 2026) | `en-youtube-05` dev log 01; `en-youtube-04` All the Way In; `en-shorts-02` Press A to continue |
| Instagram (`instagram`) | Life cards and pictures of people; the voice-diary audience | 4:5 or 3:4 feed, 9:16 Reels; key content inside the 3:4 grid crop | Carousels of 2-12; Reels 12-60 s | 2 a week | Thu 09:00; Wed 12:00 and 18:00 (Buffer 2026, 9.6 million posts) | `en-instagram-08` Save 2026?; `en-instagram-09` Snow day; `en-instagram-05` Small things count |
| TikTok (`tiktok`) | Reach for the vertical cuts at low extra effort | 9:16, burned-in captions (no caption files) | 12-60 s | Weekly from D-8 to D+13, then one repost a month | Sun 09:00; Saturday the best day (Buffer 2026) | `en-tiktok-02` A Real Button; `en-tiktok-03` Did you save it?; `en-tiktok-01` Nan's pie |
| Hacker News (`hackernews`) | The developer audience that judges open hardware | Show HN, text by the owner, link to the board repository | — | Once (D+1) | Assumption: weekday 08:00 Pacific; no source found | `en-hackernews-01` is a list of points; the owner writes the post |
| Hackaday (`hackaday`) | Hardware credibility; editors read project pages | Project page with real photos; logs of 300-800 words | — | Page at D-14, log 2 at D-7, then monthly | — | Project page and logs by the owner; `en-hackaday-01` points for the tip |
| Reddit (`reddit`) | First-person conversations in communities that build such things | Text post with real photos first; renders labelled | — | One community a week at most | Assumption: weekday morning US Eastern | `en-reddit-02` r/PrintedCircuitBoard; `en-reddit-01` r/esp32; `en-reddit-03` r/oldrecipes (value only, no product) |
| GitHub (`github`) | Proof developers can check; stars and watchers are public numbers | README, social preview 1280 x 640 under 1 MB, Discussions | — | Monthly status | — | `en-github-01` Discussions are open; `en-github-02` Status: January |
| Email (`email`) | The only list we own abroad; we promised "one mail to confirm, one when it can be backed, at most one a month in between" | Plain text, no tracking pixels, no individually tracked links | 200-400 words | Monthly, once the list is open | Assumption: Wed 09:00 ET | `en-email-01` after confirmation; `en-email-02` one month on; `en-email-03` only at K |
| LinkedIn (`linkedin`, optional) | Engineering leads and press, from the owner's own account | Text with one square picture; link in the first comment | 150-300 words | Twice | Wed 16:00 (Buffer 2026) | `en-linkedin-02` There is no photograph yet; `en-linkedin-01` Where should an agent ask? |
| Press (`press`) | A few editors who cover small hardware | Press kit page, five personal notes | — | Once in G0, again at G1 | — | `en-press-01` (never sent to Hackaday) |
| Crowdfunding (`crowdfunding`), Product Hunt (`producthunt`) | Gated (S, K); Product Hunt does not feature hardware or waitlisted products unless the software side is usable | — | — | — | — | `en-crowdfunding-01`, `en-producthunt-01` in `plan/gated.json` |

### 6.2 Chinese channels

No reliable public data on posting times for Chinese platforms was found on 2026-12-24,
so every Chinese time below is an assumption tested as in section 6.3.

| Channel (key) | Why this channel | Format | Length | Frequency | Time (assumption) | First three posts |
|---|---|---|---|---|---|---|
| WeChat official account (`gongzhonghao`) | The only list we own in China; long articles state limits properly | Article; cover 2.35:1 with a centred 1:1 safe square (most readers see only the square) | 1,500-3,000 characters | Weekly | 07:30 and 21:00 | `zh-gongzhonghao-04` founder letter; `-02` why a real button; `-05` how to make a life card |
| Bilibili (`bilibili`) | Dev logs build trust; long development films are among the strongest routes for small hardware in China | 16:9, 1080p, average bitrate under 6,000 kbps to avoid forced re-encoding (Appendix C, secondary) | Dev logs 3-6 min; films 20-60 s | Weekly | 18:00; premiere 12:00 | `zh-bilibili-05` dev log 01; `-04` A Real Button; `-02` All the Way In |
| Xiaohongshu (`xiaohongshu`) | Scenes and feelings; the home of the life cards; the cover decides the click | 3:4, 1080 x 1440; up to 18 images; title within 20 characters, text within 1,000 (Appendix C, secondary) | 3-12 images; video 15-60 s | 2-3 a week | 20:00 | `zh-xiaohongshu-06` why a real button; `-01` life cards like cassette labels; `-07` the board as a picture |
| Douyin (`douyin`) | Reach for the vertical cuts; tests of openings | 9:16, 1080 x 1920; type inside x 96-904, y 260-1500 (house rule, the stricter of the published figures) | 12-60 s | 1-2 a week | 19:00 | `zh-douyin-05` A Real Button; `-06` All the Way In; `-01` Save |
| WeChat Channels (`shipinhao`) | Forwarded by grown children into family chats, the most natural route for films about older people (assumption to test) | 9:16; subject inside the central 1080 x 1260 band | 20-60 s | Weekly | 20:00; New Year's Eve 17:00 | `zh-shipinhao-05` teaser; `-01` Save; `-02` Take your time |
| Weibo (`weibo`) | Presence on the premiere and on holidays; topics written #topic# | 16:9 or 1:1 | 6-60 s | On occasions | 12:00; premiere 12:30, after Bilibili and Channels | `zh-weibo-06` "2026, save?"; `-05` Press A to continue; `-04` All the Way In |
| Zhihu (`zhihu`) | Answers to real questions, found through search and cited | Answer or article; no AI declaration function, so declared in the text | 2,000-4,000 characters | Every two weeks | 21:00 | `zh-zhihu-02` how to design permission prompts; `-03` the open board (to write; B drafts, A approves); `-01` keeping parents' voices |
| Jike (`jike`, optional) | Short discussions with designers, programmers and hardware people | Short text with a 1:1 picture | 200-400 characters | 3 posts | 12:00 | `zh-jike-03` find the mistakes in the board; `-01` people may be generated, the product may not; `-02` the cursor starts on "Deny" |
| V2EX (`v2ex`, optional) | Developers in the "share & create" node | Post with renders and real V3 photos only | — | 2 posts | Morning | `zh-v2ex-01`, `-02`: the library gives drafts; V2EX does not accept AI-generated content, so A rewrites them in their own words |
| Kuaishou (`kuaishou`, optional) | The same vertical films at low extra effort | 9:16 | 20-25 s | 2 posts | 19:00 | `zh-kuaishou-01` hold, speak, let go; `-02` Grandma, I can ride a bike |
| Chinese press (`press`) | A few technology and design editors | Press note and kit | — | Once, D+1 | — | `zh-press-01`, B drafts, A sends in person |

Xiaohongshu, Douyin, Channels and Kuaishou posts carry no external links; WeChat articles use "read more"; Bilibili descriptions
carry the plain address.

### 6.3 Turning assumed times into facts

For each channel pick two slots and alternate them through seeding and echo, at least six posts per slot. Compare the median of
"views 24 hours after posting divided by followers at posting time". Move to the other slot only if it is at least 30 % better;
change each channel's slot once at most, and record the result in the weekly report.

### 6.4 Who carries how much

The hours below are estimated from the calendar with the rates of section 6.6, plus the first-week tasks of section 17 and the
daily duties: replies (B and C about 1.25 hours a day each; A about half an hour a day for technical, privacy and legal
questions, an hour a day in the premiere week, on call only during the holiday) and the Monday report. They are estimates for
planning the rota, not measurements.

<!-- load:start -->
| Week | Dates | A | B | C | A's main items |
|---|---|---|---|---|---|
| 1 | Dec 28–Jan 3 | 20 | 32 | 26 | Write the Hackaday.io project page (posted on Monday) 3 h; Film the real approval for dev log 01 2.5 h; X `en-x-03` 2 h; WeChat official account `zh-gongzhonghao-04` 1.5 h |
| 2 | Jan 4–Jan 10 | 12 | 22 | 17 | Reddit `en-reddit-02` 3.5 h; V2EX `zh-v2ex-01` 3 h |
| 3 | Jan 11–Jan 17 | 10 | 20 | 14 | Reddit `en-reddit-01` 3.5 h; Hackaday 2 h |
| 4 | Jan 18–Jan 24 | 18 | 27 | 18 | Hacker News `en-hackernews-01` 6 h; Hackaday `en-hackaday-01` 2 h; Press `zh-press-01` 1 h; Zhihu `zh-zhihu-03` 1 h |
| 5 | Jan 25–Jan 31 | 14 | 30 | 23 | Reddit 3.5 h; Bilibili `zh-bilibili-06` 2 h; Reddit `en-reddit-03` 1.5 h; Press `en-press-01` 1 h |
| 6 | Feb 1–Feb 7 | 8 | 18 | 15 | Reddit 3.5 h; X `en-x-14` 1 h |
| 7 | Feb 8–Feb 14 | 2 | 11 | 12 | — |
| 8 | Feb 15–Feb 21 | 17 | 18 | 15 | V2EX `zh-v2ex-02` 3 h; WeChat official account `zh-gongzhonghao-06` 3 h; Hackaday 2 h; Bilibili `zh-bilibili-07` 2 h |
<!-- load:end -->

<!-- loadsum:start -->
By this table A needs about 20 hours in week 1 and about 18 in the premiere week, about 101 hours over the eight weeks (about 13 a week on average); B peaks at about 32 hours a week and C at about 26.
<!-- loadsum:end -->

Three conclusions follow.

1. The first draft of this plan assumed about 10 hours a week for A. The calendar does not support that. Even after moving
   drafting work to B and C, A's first week and premiere week stay near or above 20 hours, because the destination audit, the
   dev-log filming, the founder letter, the Hackaday page and Show HN can only be done by A.
2. To keep A's share as small as it is, B and C draft and A reviews for 30 minutes: the Zhihu article on the open board
   (`zh-zhihu-03`), both press notes, both LinkedIn posts, the GitHub welcome post; the founder letter is dictated by A and
   drafted by B. Community posts on Hacker News, Hackaday, Reddit and V2EX stay with A, because those communities expect the
   person who built it.
3. A is also the only engineer building the sample that unlocks G1 and K. Every campaign hour of A is an hour not spent on the
   sample. If A's hours are needed for the sample, the two-person cut of section 6.5 applies to A's channels first (Reddit,
   LinkedIn, Hackaday logs every two months); the dev logs stay, because they are the evidence.

### 6.5 With two people

A also takes X and keeps the developer channels that A must write anyway (Hacker News, Hackaday, Reddit, V2EX); B takes all Chinese
channels. Paused: TikTok, LinkedIn, Jike, Kuaishou, Weibo; Zhihu once a month; Instagram carries life cards only; Douyin and
Channels share one vertical post. Before choosing this cut, re-run the load table: A's hours rise by the international posting
time that C carries today.

### 6.6 Time per task (estimates, for the rota and the table in 6.4)

| Task | Who | Time |
|---|---|---|
| Xiaohongshu note (pictures, text, notices, posting) | B | 1.5 h |
| X or Instagram post (copy, labels, captions, posting) | C | 0.75 h; thread 1 h |
| Vertical film post with declarations | B or C | 0.5 h |
| YouTube upload (title, chapters, SRT, declarations) | C | 1 h |
| WeChat article: writing / layout and posting / review | A or B / B / A | 3 h / 1.5 h / 0.5 h |
| Dev log: filming / editing / English subtitles and upload | A / B / C | 2-2.5 h / 4-5.5 h / 2 h |
| Show HN, plus replies that night | A | 2 h + 4 h |
| Reddit post plus replies; V2EX rewrite plus replies | A | 3.5 h; 3 h |
| Hackaday project page; log | A | 3 h; 2 h |
| Monthly letter | A writes, C sends | 1.5 h + 0.5 h |
| Paid item (set-up and monitoring) | B or C | 1 h per arm |
| Daily replies | B, C | 1-1.5 h each |
| Weekly report | C | 1.5 h; review 30 min for all three |

---

## 7. The placement calendar

The full calendar is `plan/calendar.json`; the campaign page renders it as a calendar and appendix A lists every item. Each item
states the day and time with its time zone, the channel, the copy file, the assets (film and poster ids), who does it and how
many hours each person spends, why, which number to watch, and which notices it must carry.

<!-- counts:start -->
The calendar has 177 items: 91 in Chinese and 86 in English, 6 of them paid (run only if the owner chose a budget frame and the condition holds). The texts of 140 items can be posted as they are (132 ids); 23 have gaps to fill, mostly monthly records and facts known only after filming; 7 are drafts that the poster rewrites in their own words; 7 are written by the owner and never enter the library. 13 items need real pictures of the previous board (shot list in section 17) and are not posted without them.
<!-- counts:end -->

Copy ids are the ids of the copy library, `<lang>-<channel>-<nn>`, with files at `copy/<lang>/<channel>-<nn>-*.md`. Channel keys
follow `copy/channels.json`: `x`, `youtube`, `shorts`, `instagram`, `tiktok`, `linkedin`, `reddit`, `hackernews`, `hackaday`,
`github`, `email`, `press`, `crowdfunding`, `producthunt`; in Chinese `gongzhonghao` (WeChat official account), `xiaohongshu`,
`douyin`, `shipinhao` (WeChat Channels), `bilibili`, `weibo`, `zhihu`, `jike`, `v2ex`, `kuaishou`, `press`.

Every item has a `copy_status`: `ready` (the text is in the library), `to-write` (the plan needs a text the library does not
have yet; most are life-card prompts, monthly letters, status posts and dev-log descriptions written from that month's facts),
or `owner` (the Hackaday.io page and logs, r/ClaudeAI, r/cyberdeck: the owner writes them and they never enter the library).
The library entries for Hacker News, the Hackaday tip, Reddit and V2EX are lists of points: the owner rewrites them in their own
words, because those communities do not accept generated text. `plan/check.py` lists every id still to be written and every
picture or film that is not rendered yet, with the date it is first needed.

An id may appear more than once only for a boost (`boost`, of the original post), a repost with one variable changed
(`repost`), or the arms of a paid test (`ad`, with a `variant`).

The library also holds items that are not scheduled: the reply library (`en-reply-01` to `-05`, `zh-reply-01` to `-04`, section
13), the one-liners for bios (`en-oneliner-01`, `zh-oneliner-01`), and the paid and creator texts (`en-ads-*`, `zh-ads-*`,
`zh-creator-*`), whose use sections 9 and 10 restrict.

**Notice tags** (column "Notices" of appendix A):

- **AI**: "Contains AI-generated content" in the first frame or inside the picture, and the platform's AI declaration.
- **render**: "3D renderings. Product in development; appearance and specifications are subject to change."
- **AI product**: the card in the film was drawn by the video model, so the post adds "The card in this film is generated; the
  product is shown accurately in our 3D renderings."
- **AI people**: "Contains AI-generated people", on every English item with generated people. New York's synthetic-performer
  law (NY GBL 396-b, in force 2026-06-09) covers advertisements, and an organic post of our own film about our own product is an
  advertisement.
- **trademark**: the Nintendo line in the same piece.
- **FCC**: the FCC notice, in full, in the caption or the first reply. It is on every English item that shows or describes the
  device, not only on posts that link the landing page (47 CFR 2.803(d)(2)(iii)(A)). The film end cards do not
  carry it, so the post text must. Only English items with no product in them (the life-card prompts, the holiday note, the
  recipe post on r/oldrecipes) go without.

`plan/check.py` fails if an English item that shows the device lacks FCC, if an English item with generated people lacks AI
people, or if a copy text names a 3D rendering, Game Boy Advance or AI-generated content and the row lacks the matching tag.

Sequences after the sample and after certification are in appendix B (`plan/gated.json`, counted from the anchors E, S, K and C).

---

## 8. Life cards

### 8.1 What it is

A label for one thing in a life, the way one labelled a cassette: a pixel scene, a title, a date, one line and a number, with
the upper left corner cut at forty-five degrees as on ANet Card. People make it on the campaign page with the card maker
(`page/maker`) and save it to their own phone or computer.

It needs no product. Anyone can make one today without knowing what ANet Card is, and the gesture of saving arrives in their
life before the device does.

### 8.2 Privacy by design

- No upload, no account, no analytics, no cookies. The card is drawn in the browser and lands on the person's device only when
  they press save (the maker says so under the form).
- We do **not** know how many cards are made, on purpose. We count only cards that people choose to post publicly (section 8.6).
- If the owner wants to know how often "save" is pressed, the only acceptable way is a count with no address and no cookie,
  stated on the page. This plan recommends against it, so that "we do not know which cards you make" stays true.

### 8.3 What the maker does

What exists (read from `page/maker/README.md` and `maker.js` on 2026-12-24):

| Item | The maker today |
|---|---|
| Card | Portrait card of 228 x 272 of its own pixels, cut corner upper left; the scene window is 204 x 128, nearly the proportions of ANet Card |
| Parts | 24 pixel scenes, title, date, one line, a number, six colours, three styles (cartridge, night, two-tone) |
| Limits | Chinese: title 24, date 17, line 48 characters; English: title 40, date 32, line 96 characters; longer text ends with an ellipsis and the maker says so |
| Export | PNG 1080 x 1440 (3:4) and 1080 x 1920 (9:16): the card at four times its size on cream paper, the line "You can't reload a life. You can save it." and the wordmark |
| AI label | "AI-generated" / "AI 生成" on every export at 60 px (over 5 % of the short side), plus a PNG text record `AIGC` (GB 45438-2025 5.2 and 6.1; EU AI Act Art. 50), because every scene was generated with an image model and then reduced to a fixed pixel grid and palette |
| Not done | Leaderboards, prize draws, "like to win", rewards for sharing. Incentivised sharing is against WeChat's rules and those of most platforms, and against the spirit of the thing |

Two requests are met: a line under the form asks to leave out a child's full name, school and address if other people will see the
card, and the campaign page has the anchor `#cards`, so that links in posts land on the maker.

A print version at true size is not planned. No post says the card fits a cassette case or prints at the size of ANet Card.

### 8.4 How it spreads

1. One prompt per calendar week (section 8.5) on Instagram and Xiaohongshu, with one example card of the poster series, marked as an
   example. We never pose as users and never invent user cards.
2. People decide for themselves whether to share: with family, on Instagram with #LifeCards, on Xiaohongshu with #人生卡片.
3. Printed cards get photographed. We repost only with the maker's consent.
4. About once a month, "Cards you made": only makers who agreed in writing, with credit; never a card with a child's face, full
   name or school.
5. In Chinese, the WeChat article "Twelve questions to ask your parents" and the cards refer to each other: record it first,
   then make a card to remember it.

### 8.5 Twelve weekly prompts

Each week's example is one of the twelve cards of the poster series (`posters/cards/cards.js`, drawn by the same code as the
maker). The English and the Chinese series are twelve different memories each, written separately. The lines below are copied
from `cards.js` as of 2026-12-24; if the file changes, the posts follow the file.

English series (Instagram `en-instagram-08` to `-19`; week 1 also on X as `en-x-11`):

| Week | Posted | Prompt | Example card (id · its line) |
|---|---|---|---|
| 1 | 31 Dec (D-18) | Save 2026: an ordinary day is enough | `cards-06` A Tuesday, nothing special: "Toast, rain, the radio on." |
| 2 | 6 Jan (D-12) | Snow day | `cards-08`: "The radio said our school was shut. We were in the snow before breakfast." |
| 3 | 13 Jan (D-5) | Our first computer | `cards-11`: "10 PRINT "HELLO" 20 GOTO 10. It ran all night." |
| 4 | 20 Jan (D+2) | The tape you knew by heart | `cards-02` Dad's tape for the drive: "Same tape every summer. By the coast we knew every word." |
| 5 | 27 Jan (D+9) | Their handwriting | `cards-03` Nan's handwriting: "She crossed her sevens. Every card, every year." |
| 6 | 3 Feb (D+16) | The night the lights went out | `cards-04` The power cut: "No lights, no telly. Dad taught us rummy by candlelight." |
| 7 | 10 Feb (D+23) | The day you left | `cards-12` The day I left: "Mum waved until we turned the corner." |
| 8 | 17 Feb (D+30) | First pay packet | `cards-05`: "Cash in a brown envelope. Flowers for Mum first." |
| 9 | 24 Feb (D+37) | The dog came too | `cards-01`: "Every summer he rode in the back, his nose in our hair, all the way to Cornwall." |
| 10 | 3 Mar (D+44) | Grandad's allotment | `cards-09`: "He let me eat the peas straight from the pod." |
| 11 | 10 Mar (D+51) | The parents' race | `cards-07`: "Dad ran it in his work shoes. Last, and waving the whole way." |
| 12 | 17 Mar (D+58) | Chips on the sea wall | `cards-10`: "The gulls were braver than we were." |

Chinese series (Xiaohongshu: week 1 is `zh-xiaohongshu-01` with all twelve cards; then `zh-xiaohongshu-13` to `-24`, of which
`-18` is "Cards you made" on the first day of the New Year). Each line with an English gloss:

| Week | Posted | Prompt | Example card (id · its line · gloss) |
|---|---|---|---|
| 1 | 31 Dec (D-18) | 给 2026 存一张，哪怕是没什么特别的一天 (save one card for 2026, even an ordinary day) | `cards-12` 今天，没什么特别的: "吃完饭，和妈妈一起洗了碗。窗外下着小雨。" (After dinner I did the dishes with Mum. A light rain outside.) |
| 2 | 6 Jan (D-12) | 搬家那天 (moving day) | `cards-06`: "东西都搬上了车。门框上的身高线，带不走。" (Everything went onto the truck. The height marks on the door frame stayed behind.) |
| 3 | 12 Jan (D-6) | 爸爸的自行车后座 (the back seat of Dad's bicycle) | `cards-03`: "看不见前面的路，只看得见爸爸的背。" (I couldn't see the road ahead, only Dad's back.) |
| 4 | 21 Jan (D+3) | 小时候的一个夏夜 (a summer night of childhood) | `cards-05` 停电的夏夜: "电一停，整条街的人都搬着凳子出来了。" (When the power went, the whole street brought their stools outside.) |
| 5 | 28 Jan (D+10) | 只有一个人会做的那道菜 (the dish only one person can make) | `cards-02` 外婆的红烧肉: "锅一响，我就踩着小板凳凑过去。第一块，总是我的。" (At the first sizzle I climbed onto my little stool. The first piece was always mine.) |
| 6 | 3 Feb (D+16) | 回家的那趟车 (the train home) | `cards-11` 等绿皮车: "车晚点了四个钟头。爸爸把我揣在大衣里。" (The train was four hours late. Dad tucked me inside his coat.) |
| 7 | 10 Feb (D+23) | 过年翻出来的一样旧东西 (an old thing found over the holiday) | `cards-10` 妈妈的手写地址本: "好多号码早就打不通了，她一页也没撕。" (Many of the numbers stopped working long ago. She never tore out a page.) |
| 8 | 17 Feb (D+30) | 第一次领工资 (first pay) | `cards-08`: "先给妈妈买了件羊毛衫，剩下的交了房租。" (First a wool cardigan for Mum; the rest went on rent.) |
| 9 | 24 Feb (D+37) | 第一次骑车 (first bike ride) | `cards-01`: "爸爸说他一直扶着。回头一看，他在老远的地方。" (Dad said he was holding on the whole time. I looked back; he was far behind.) |
| 10 | 3 Mar (D+44) | 考砸了那天 (the day the exam went wrong) | `cards-07`: "爸爸一句话也没说，给我煮了碗面，卧了两个蛋。" (Dad didn't say a word. He cooked me noodles with two eggs.) |
| 11 | 10 Mar (D+51) | 最后一颗乳牙 (the last milk tooth) | `cards-04`: "下边的牙要扔上房顶。这是最后一颗。" (Lower teeth go up on the roof. This was the last one.) |
| 12 | 17 Mar (D+58) | 一封等了很久的信 (a letter long waited for) | `cards-09` 接到录取通知书: "邮递员在门口喊我的名字，半条胡同都听见了。" (The postman called my name at the gate; half the lane heard it.) |

### 8.6 Measuring it

Every Monday C (Instagram, X) and B (Xiaohongshu, Weibo) search the tags and count cards posted publicly by **others**, logging
the links. No chasing by direct message, no counting of private shares. Decision rules in section 11.3.

---

## 9. Creators and communities

### 9.1 Who, and when

| Type | Where | G0 (now) | G1 (after the sample) |
|---|---|---|---|
| Hardware and embedded creators, editors of small-hardware newsletters (candidates: Hackaday, Hackster, CNX Software; contact routes to be checked) | YouTube, newsletters | Show them the open board; lend a spare V3 board if A confirms there are any (decision D4), stated in their piece as "the previous-generation board; no fourth-generation sample exists yet" | Lend a fourth-generation unit |
| Developers who build with coding agents | X, YouTube, Reddit, LinkedIn | Invite them to try ANet Inbox with a V3 board | Lend a unit |
| Journaling and voice-note creators | YouTube, Instagram | Invite them to make life cards; no request to mention the product | Lend a unit |
| Maker communities | r/esp32, r/PrintedCircuitBoard, r/cyberdeck, r/ClaudeAI; GitHub Discussions | Owner posts, first person, after reading each sidebar; modmail first where required | Project logs with the real unit |
| Chinese open-hardware and embedded creators | Bilibili | Invite them to look at the open board; V3 loans as above | Lend a unit |
| Chinese family, parenting and older-people creators | Xiaohongshu, Channels, Kuaishou | Invite them to make life cards or to share "Twelve questions"; no request to mention the product | Lend a unit; never a child presenting it |
| Chinese communities | OSHWHub (the board is drawn in JLCEDA, so publishing the project there is natural), V2EX "share & create", GitHub Discussions | The owner posts after reading each community's rules | Sample logs |

The library's three paid creator scripts (`zh-creator-01` to `-03`) were written for paid work before a sample exists. The plan
holds them until G1: Art. 38 of the PRC Advertising Law lets an endorser recommend only what they have used, and US practice
(16 CFR 255.1) points the same way. Once creators have used a unit, the scripts are rewritten in that voice and filed through
the platforms (`plan/gated.json`, S+7).

### 9.2 How we approach people

1. Watch three months of their work before writing. One note per person, saying who we are, what exists (V3, firmware 0.6.2,
   design files) and what does not (fourth-generation sample, certification, price).
2. Attach the public fact sheet (`brief/facts.md` without its last section). Never a script, never talking points.
3. Never ask for a positive verdict, a deletion of criticism, or approval rights. If they wish, we point out factual errors
   only; opinions are theirs.
4. No payment for content before the sample. Afterwards, paid work goes through the platform's own tools and labels ("Paid
   partnership" on Instagram, the branded-content setting on TikTok; Pugongying, Huahuo and Xingtu in China, marked as
   advertising), and the creator must have used the unit (FTC 16 CFR 255.1 and 255.5; PRC Advertising Law Art. 38).
5. No creators under 18 abroad; in China, never a child under ten presenting the product.
6. Keep the agreement, the disclosure and the link for three years.

### 9.3 Disclosure lines

- Loan, unpaid: "ANet lent me this prototype and I'll send it back. They checked the facts in this video; they did not see or
  change my opinion."
- Paid: the platform's paid-partnership label plus an opening line "This is a paid partnership with ANet."
- Team members: "I work at ANet."

---

## 10. Paid media

### 10.1 Three frames

All amounts in CNY; USD lines are converted at the bank's rate on the day. Details in `plan/budget.json`.

| Frame | Total | When | Allocation |
|---|---|---|---|
| 0 | CNY 0 | Always | Everything organic; the cost is the time in section 6.4 |
| Small | CNY 8,000 | G0; test T3 only once the waiting list is open and records sources | Xiaohongshu boosts 1,500; Douyin test T1 1,500; Channels boost 1,000; Meta A/B test T3 2,000 (the test needs about USD 276); reserve 2,000 |
| Medium | CNY 40,000 | Small lines as above; the rest only after G1 | Small 8,000; loan shipping and insurance 3,000; real photography 5,000; paid creators 12,000; Kickstarter pre-launch follower ads 8,000 (about USD 1,100 at an assumed CNY 7.2 per USD; only after the pre-launch page is approved and with the owner's written go-ahead); Xiaohongshu Juguang creative test 2,000; reserve 2,000 |

### 10.2 Why paid media buys learning now

The price is still at the planning stage and no order can be taken before the sample and the gates, so there is no basis for
saying what an address is worth. Paid media in this plan therefore answers questions (which story, which opening, which cover
holds people) and never buys addresses. Kickstarter's own guidance that 0.5 to 5 % of email leads become backers
(<https://updates.kickstarter.com/the-beginners-prelaunch-playbook-for-tabletop-role-playing-game-ads/>)
is used only in the go/no-go formula of section 11.4.

### 10.3 One rule for paid material

Paid material follows the rule for children of section 3, film by film in section 15. What may not be used is listed by id in
`plan/unpaid.json`; `copy/build.py` and `plan/check.py` check every paid text and row against it:

- Abroad: adults only, no child in any shot; no game pads or other console cues; no third-party marks.
- China: no child under ten holds, uses or recommends the card; no game pads or other console cues; no third-party marks.

That excludes from paid use: `save-60` (the 1995 scene with game pads), `first-22` (children use the card), `ad-saveit` and
`ad-cundang` (both open in 1995 on two children with game pads), `ad-shengao`, `ad-manman`, `ad-songshou` and `ad-letgo` (a child
of about six holds the card), `ad-nanpie` (a boy of about ten records); abroad also `slow-25` (a child runs in at the door) and `key-song` (the
granddaughter sings). `ad-guangbo` (a boy of about ten hands the card to his grandfather) waits for counsel.

Four scene films show adults only and may be used in paid placements: `ad-daole` and `ad-diantou` in China, `ad-getthere` and
`ad-permission` abroad. The paid cut of the key film, `keys-21ad`, names no third-party mark and may be used in both.

### 10.4 Test design

One variable at a time. Before a test starts, write down the metric, the sample size per arm and the maximum spend. No verdict
before the sample size is reached. Same audience, same window, same budget per arm.

Sample size, two proportions, two-sided α = 0.05, power 0.8:

> n per arm = (z₀.₉₇₅ + z₀.₈)² × [p₁(1 − p₁) + p₂(1 − p₂)] ÷ (p₁ − p₂)², with (1.960 + 0.842)² = 7.849

| Baseline p₁ | Lift to detect | p₂ | n per arm | Source of the baseline |
|---|---|---|---|---|
| 0.73 % click-through | +50 % | 1.10 % | 10,650 impressions | TikTok electronics median CTR (Influee 2025; another vendor reports 2.59 %, so treat as a range) |
| 1.71 % click-through | +30 % | 2.22 % | 11,496 impressions | Meta traffic campaigns 2025 (WordStream) |
| 3 % interaction | +30 % | 3.9 % | 6,452 views | Xiaohongshu practitioner floor (estimate grade) |
| 5 % click or sign-up | +50 % | 7.5 % | 1,468 | Unbounce landing-page median 6.6 %, rounded down |
| 30 % completion | +20 % | 36 % | 961 plays | Assumption; the Douyin "30 % completion" figure is trainer folklore |

Spend per arm = n ÷ 1000 × CPM for impression metrics, or n × CPC for click metrics. Measure the CPM with the first CNY 100 (or
USD 15) and put it into the formula; never budget on someone else's CPM.

| Test | Frame | Variable | Copy and assets | Metric | n per arm | Expected spend |
|---|---|---|---|---|---|---|
| T3, Meta A/B | Small | The story: family (arm A) vs. agents (arm B). Each arm carries its own line, so this tests the story as a unit, not a single word | Arm A: the text of `en-ads-01` variant D with `ad-getthere-19-en-9x16` ("When You Get There": a mother hands the card to her grown son at a station; adults only); arm B: `en-ads-02` variant E with `ad-permission-19-en-9x16` ("Permission": a couple at two in the morning, a request from an agent; adults only) | Outbound CTR | 11,496 impressions | About USD 138 per arm at about USD 12 CPM (derived: CPC USD 0.70 x CTR 1.71 % x 1000) |
| T1, Douyin (Ocean Engine; DOU+ if no business account, with the caveat that DOU+ only boosts published videos, so the arms differ in age) | Small | Headline and text A vs. B, same film | `zh-ads-01` A and B with `save-30-zh-9x16` | Completion rate | 961 plays | Price measured first; cap CNY 1,500 |
| B1, Xiaohongshu boost | Small | Not a test: boost only notes with at least 3 % interaction after 48 h | `zh-xiaohongshu-12` | Saves per 1,000 impressions | — | CNY 600 cap per note |
| B2, Channels boost | Small | Boost of "Take your time" | `zh-shipinhao-02` | Forwards per CNY 100 | — | CNY 1,000 cap |
| Juguang and Ocean Engine creative | Medium, after G1 | Cover: real photo vs. render | `zh-ads-04`, `zh-ads-05` | Cover click-through | From the measured baseline | CNY 2,000 |

T3 tells us something strategic: whether "a diary you talk to" or "it asks before it acts" brings more people to the landing
page. It needs the waiting list open and the source captured (section 12.2); otherwise it measures clicks only. Both films
are 19-second scenes with adults only, so the arms differ in the story they tell and in nothing else.

The paid texts of the library (`en-ads-01`, `-02`, `zh-ads-01` to `-05`) name the film or picture for every variant, chosen by
section 10.3. Before changing one, check section 15.

Before boosting on Xiaohongshu or Channels, B checks on a test note whether the platform marks the boost as an advertisement. If
it does not, the boosted text carries "广告" (Internet Advertising Measures Art. 9). The check is due before D+2.

### 10.5 Stop rules

1. At the planned sample size, run a two-proportion z-test; only p < 0.05 counts as a difference. Otherwise record "no
   difference" and keep the simpler, cheaper arm.
2. Zero conversions: with an expected conversion p, stop after k = ln(0.05) ÷ ln(1 − p) clicks without a single sign-up and
   check the page and the link. p = 5 %: k = 59; p = 3 %: k = 99; p = 2 %: k = 149.
3. Delivery: if spend reaches twice the plan before the sample size, stop and check targeting and ad review.
4. Content: if more than 2 % of comments call the ad misleading, or the platform flags it, stop at once; A reviews.
5. Before any paid post, B or C confirms that the asset is cleared for paid use (sections 10.3 and 15), that the trademark-free
   version is used, and that the AI, AI-people and render notices are present. Every US-facing ad carries the FCC notice in the
   creative or the expanded text.

---

## 11. KPI tree

### 11.1 The tree

```
Goal: when the sample exists, enough people have chosen to hear from us, and they believe us
├─ Owned audience (reported per platform, never added up)
│   ├─ X, YouTube, Instagram followers
│   ├─ GitHub stars and watchers (ANetCardPCB, ANetCard)
│   ├─ confirmed waiting-list addresses (once the list is open)
│   └─ in China: WeChat, Bilibili, Xiaohongshu, Douyin and Channels followers
├─ Trust
│   ├─ average view duration of the dev logs
│   ├─ issues, discussions and pull requests opened by others
│   ├─ factual corrections (fewer is better; each within 24 h)
│   └─ median time to first reply
└─ Participation
    ├─ life cards posted publicly by others
    ├─ saves and shares
    └─ replies in which people tell their own story
Drivers: impressions and plays → completion → engagement → clicks → sign-ups → confirmation
```

### 11.2 Definitions, sources and targets

Every target is an **assumption** with its derivation. After week 1 the targets are corrected once against measured baselines
and then left alone.

| Metric | Definition | Source | Target at D+30 (assumption) | Derivation |
|---|---|---|---|---|
| Plays of "Save" | Sum over platforms (definitions differ; a total, not a rate) | Platform dashboards | No basis yet; set after week 1 | The 50,000 to 250,000 of comparable products came mostly from creators' reposts; this plan has no paid creators before G1, so that range is no target. After week 1: followers at D-21 x median reach per post as a share of followers x posts of "Save" per platform |
| Median views per short video | Views 7 days after posting, median per channel | TikTok, Douyin, Channels | 300-1,000 | Socialinsider 2025: brand accounts with 1-5 k followers, median 350 per video (<https://www.socialinsider.io/social-media-benchmarks/tiktok>) |
| Engagement rate | Engagements ÷ reach | X, Instagram, TikTok | X 2.5 %, Instagram 5 %, TikTok 4 % | Buffer 2026 report, 2025 medians (<https://buffer.com/resources/state-of-social-media-engagement-2026/>) |
| Xiaohongshu interaction rate | (likes + saves + comments + shares) ÷ views, 7 days after posting | Creator centre | 3 % or more | Practitioner floor, estimate grade (<https://www.digitaling.com/articles/1325232.html>); definitions vary |
| Confirmed addresses | Addresses that completed double opt-in | Waiting-list export | 250 within 30 days of the list opening | 4,000-8,000 visits (assumption) × 5 % sign-up (Unbounce median 6.6 %, rounded down for a new brand) × 80 % confirmation (about one in five never confirms; secondary, original not found) = 160-320 |
| Confirmation rate | Confirmed ÷ submitted | Database | 70 % or more | As above, rounded down for safety |
| Life cards by others | Public posts with the tag, not ours | Weekly manual search | 30 | No external benchmark; a learning target |
| GitHub stars | Both repositories | GitHub API | Baseline at D-21; target set after week 1 | No comparable benchmark |
| Time to first reply | Median, working hours | Manual sample | 12 h or less | Our own standard |
| Factual corrections | Errors found after publishing | Correction log | 0; when one happens, corrected within 24 h | Our own standard |

We do not measure email opens. Tracking pixels are off (France's CNIL deliberation 2026-042 requires consent for them) and links are not tracked per person. Email is judged by unsubscribes, replies and confirmations.

### 11.3 Which number triggers which decision

| When | Rule | Decision |
|---|---|---|
| From D+7, each short-video channel | Median views over the first 6 posts below 300 | Halve the frequency; move the hours to the channel with the most new follows per hour of work |
| Instagram, Xiaohongshu | Six posts in a row below the engagement target | Change one variable (cover style) for the next four |
| Life cards | Fewer than 10 public cards by others at D+3 (after four prompts) | Add a pre-filled example to the maker; A, B and C each invite five people they know personally |
| Life cards | Fewer than 30 at D+30 | Every two weeks instead of weekly and new prompts; at 30 or more, keep weekly |
| Waiting list | Confirmation rate below 70 % | Test the confirmation mail in Gmail, Outlook and other large providers for the spam folder; check the subject |
| Paid tests | Section 10.5 | — |
| D+30, every channel | New follows plus saves per hour of work below the median of all channels | Monthly only |
| Monthly letter | Unsubscribes more than twice those of the previous letter | A reviews tone and length |
| Weekly report | A's recorded campaign hours above 20 in two consecutive weeks | Apply the two-person cut to A's channels first (section 6.4) |

### 11.4 Kickstarter go/no-go

> backers needed B = funding goal ÷ average pledge; confirmed list needed L = B ÷ r

| B | r = 1 % | r = 2 % | r = 5 % |
|---|---|---|---|
| 300 | 30,000 | 15,000 | 6,000 |
| 500 | 50,000 | 25,000 | 10,000 |
| 1,000 | 100,000 | 50,000 | 20,000 |

Rule: launch when the confirmed list is at least B ÷ 0.02; between B ÷ 0.05 and B ÷ 0.02, lower the goal or build for another
month; below B ÷ 0.05, do not launch. Our estimate: a first campaign target of 500 to 2,000 backers is
defensible and 10,000 or more is not (compare Bangle.js 2 at 2,094 backers and CardputerZero, which had
M5Stack's existing audience, at 12,014 by mid-campaign). The table shows how large an email-only list must be. Paid
reservations convert far better (20 to 40 %, Kickstarter's guidance) but are conditional sales under FCC rules and need legal
advice first (47 CFR 2.803(d)(2)(i)).

---

## 12. Measurement

### 12.1 UTM rules (`plan/utm.json`)

| Parameter | Rule |
|---|---|
| utm_source | The channel key of `copy/channels.json`, lower case: x, youtube, shorts, instagram, tiktok, linkedin, email, press, github, and the Chinese keys gongzhonghao, shipinhao, bilibili, weibo, zhihu, jike, v2ex |
| utm_medium | One of social, video, community, email, press, paid, crowdfunding, qr, bio |
| utm_campaign | `anet-2027q1` from D-21 to D+30; `anet-monthly` afterwards; `anet-ks` during the campaign |
| utm_content | The copy id of the item, for example `en-x-08`, so that every click belongs to one text |
| utm_term | Paid only: test id and variant, for example `t3-d` |
| Format | ASCII, lower case, hyphens; no spaces, no personal data, no free text; use only the links generated in `utm.json` |
| Tagged | Only links to the landing page `/card/en/`, the one page that can record them (section 12.2) |
| Untagged | The campaign page `/launch/` (it runs no analytics by design, so parameters there could never be recorded); links to GitHub (GitHub reports referrers itself); links in Hacker News, Hackaday and Reddit posts, which the owner writes and where clean links are expected; Xiaohongshu, Douyin, Channels and Kuaishou, which carry no links |

### 12.2 Where the parameters are recorded

Honestly: nowhere, yet. GitHub Pages keeps no access logs for us, the pages run no analytics, and the waiting-list service
stores only the path of the page that carried the form and drops the query string (`site/server/core.mjs`, `sourcePath`).
Parameters become useful only once the site keeps the five utm_ values (from an allow-list) in the `source` field and names
them in the privacy notice: decision D3 in section 18. Until then only the platforms' own click counts exist.

### 12.3 Link table (status checked 2026-12-24)

| Use | Address | Status |
|---|---|---|
| Landing page, English | <https://anetresearch.github.io/ANetCardPCB/card/en/> (from the site's BASE) | Preview live with this release; the form is closed until gate E (section 2.4) |
| Campaign page with calendar and life cards | <https://anetresearch.github.io/ANetCardPCB/launch/> | Live with this release |
| Life cards | <https://anetresearch.github.io/ANetCardPCB/launch/#cards> | Anchor on the campaign page |
| Board repository | <https://github.com/ANetResearch/ANetCardPCB> | 200; README corrected (section 2.4) |
| Firmware and app | <https://github.com/ANetResearch/ANetCard> | 200; one phrase to be changed (section 2.4) |
| Board website | <https://anetresearch.github.io/ANetCardPCB/> | 200; pictures and wording corrected (section 2.4) |

Whether github.io loads reliably from mainland China is untested; B tests it on two mobile networks in week 1. A mirror in China
would need an ICP filing (decision D5).

The tagged link of every item is in `utm.json` under `links`.

### 12.4 Data sources

| Source | Who exports | When | Note |
|---|---|---|---|
| YouTube Studio, X, Instagram, TikTok dashboards | C | Mondays | Screenshot and archive; definitions differ, so rates are never compared across platforms |
| Bilibili, Xiaohongshu, Douyin, Channels, WeChat, Weibo, Zhihu dashboards | B | Mondays | Same |
| GitHub API (stars, watchers, forks) and traffic (views and clones are kept only 14 days) | C | Every Monday without fail | Needs push access |
| Waiting-list export (status, language, source, joined, confirmed) | C | Mondays | Counts only; no addresses in the report |
| Life-card searches | B, C | Mondays | Public posts by others only |
| Correction log, reply samples | B, C | Daily | — |

Every published file, text, screenshot and piece of evidence is kept for three years, the period the PRC Internet Advertising
Measures (Art. 13) require for an advertiser's own channels. C keeps the archive: `YYYY-MM-DD_channel_copyid`.

### 12.5 Weekly report (Mondays 10:00 Beijing time; C fills it in by 09:30; 30-minute review with all three)

```
# Weekly report, week N (date to date)

In one sentence: ...

| Metric | Source | This week | Last week | 4-week median | Target (assumption) | Status |
|---|---|---|---|---|---|---|
| Plays of "Save", all platforms | dashboards | | | | set after week 1 | |
| Median views per short video (TikTok / Douyin / Channels) | dashboards | | | | 300-1,000 | |
| Engagement rate (X / Instagram / TikTok) | dashboards | | | | 2.5 % / 5 % / 4 % | |
| Xiaohongshu interaction rate, median | creator centre | | | | 3 % | |
| New WeChat followers | WeChat | | | | | |
| GitHub stars (both repositories) | API | | | | | |
| Waiting list: submitted / confirmed / unsubscribed | database | | | | confirmation ≥ 70 % | |
| Life cards by others | manual search | | | | | |
| Median time to first reply | sample | | | | ≤ 12 h | |
| Factual corrections | log | | | | 0 | |
| Hours worked: A / B / C | rota | | | | table in 6.4 | |

Best three and worst three items (by each channel's main metric), each with one testable guess:
What readers ask (top five questions; FAQ updated?):
Corrections and compliance (what happened, what was done, archived?):
Decisions (which rule of section 11.3, who owns it):
Changes to next week's calendar (which rows of make.py):
```

---

## 13. Replies and crises

### 13.1 Everyday rules

1. Facts before tone. Use the fact sheet's wording; when we do not know, say "not measured yet" or "not decided yet". The
   standard answers are in the reply library: `en-reply-01` what it is and is not, `-02` voice, recordings and privacy, `-03`
   agents and approvals, `-04` price, dates and status, `-05` open files and the long term; in Chinese `zh-reply-01` product and
   buying, `-02` recording and privacy, `-03` older people and children, `-04` developers. Use its facts, in your own words.
2. Never delete criticism. Delete only what is illegal, exposes someone's private data, spams or attacks a person, and
   screenshot it first.
3. Never compare with another product; no superlatives.
4. No price or date in China. Abroad, point to the landing page, which shows the planned price; posts and replies do not write
   the number, and say that nothing is on sale.
5. A question asked a third time goes into the FAQ and into the reply library.
6. The brand account replies as "ANet Card". When A replies from their own account, they say that they made it (FTC 16 CFR 465.5 requires
   insiders' reviews to be disclosed; we extend that openness to every reply).
7. First reply within 12 working hours; privacy, security and legal questions reach A within 2 hours.
8. People write the replies. Hacker News does not allow generated or AI-edited comments, V2EX does not accept AI-generated
   content, and Xiaohongshu acts against accounts run by AI posting tools
   (<https://m.gmw.cn/2026-03/10/content_1304371172.htm>). The reply library is a reference,
   not a ghostwriter.

### 13.2 Hard questions and crises

**Privacy: "Is it always listening? Where does my voice go?"**

> No. It starts listening when you press a key, and there is no wake word. All-day recording is a setting, off by default; once
> you switch it on, it runs until you switch it off. Recordings are written as ordinary WAV files to the microSD card inside,
> which any computer can read, and the card can open its own Wi-Fi hotspot so that you can play, download and delete them in
> your phone's browser without the internet. Questions asked while holding A go to our app, ANet Local, on your own Mac in the
> same network, or to a MiniMax developer key you configure yourself; turning recordings into text and summaries needs the
> key. MiniMax is a service in mainland China, and we run no hosted service. A voice message goes sealed to your contact. With a key configured, recordings on the card are uploaded in the
> background for transcription. There is no store-only switch yet, and recordings and the key are not encrypted on the card.
> Speech in English is still in development. All of this is in our fact sheet, and the monthly letter will say when it
> changes. Please tell people before you record them.

(The basis is the fact sheet, section 语音与录音: the all-day setting, the two ways for questions, the one way for recordings, and
the upload in chunks while recording.)

**"Is this Nintendo? A modded GBA? Does it play games?"**

> No. It is not a Nintendo product, it has no licence, partnership or endorsement from Nintendo, and it does not play games.
> The body is designed around original Game Boy Advance parts, the D-pad and the rubber contacts, and the A and B caps of the
> Game Boy Advance SP, because we wanted that key travel. Which parts production units will use is not decided yet. Game Boy
> Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet
> Card is not affiliated with, sponsored or endorsed by Nintendo.

If a formal letter from Nintendo or its agents arrives: no public reply; to A and counsel within 24 hours; no new piece naming
the mark until counsel has answered.

**A claim went wrong** (for example "offline", "a week of battery", "tap with NFC", or a price in Chinese material)

> Correction: on [date] we wrote "[the words]" in [the post]. That was not accurate. The accurate statement is: [fact sheet
> text]. The post has been [edited / removed] and this correction stays pinned for seven days.

Process: whoever finds it tells B or C at once; edit or remove within one hour; correction in the same place within 24 hours;
entry in the correction log and the weekly report. Nothing that travelled widely is deleted silently. For a paid piece, stop
delivery first, then correct.

**Delay**

> Where we are: in our last letter we said the next step was [X]. It is not done yet, because [the reason]. Done since then:
> [...]. Still open: [...]. The next update comes on [date]. We will not give a date for the sample until we have a basis for
> one. You can leave the waiting list with one click: [link].

The monthly letter carries it. Playdate and the Analogue 3D both shipped later than announced. Our reading: people who love these
objects forgive waiting, not silence.

**"The films are AI. You are faking it."**

> The people and rooms in our films are generated, and every film says so from its first frame. In the main films the card
> itself is not drawn by a model: it is rendered from our design files. In the short scene films marked "the card in this
> film is generated", the card was drawn by the video model. There is no photograph of the fourth-generation card because it
> does not exist yet. Real photos and recordings of the previous-generation V3 board are here: [link].

**"The planned price sounds too low to be real."**

> It is the price we plan, not an offer, and nothing is on sale. Before anyone can pledge, the campaign page will state the
> final price and exactly what it includes, and we will not take money before then.

**"Can my child use it alone?"** (rare abroad, more common in China)

> It is not designed or certified as a children's product or a toy, and we do not offer it as one.

**A security report**: thank the reporter, take details privately, A confirms receipt within 48 hours; no public detail before
a fix; credit in the monthly letter with the reporter's consent. Never deny, never threaten.

---

## 14. Compliance checklist

The person who posts checks each line before posting and ticks it in the archive sheet; A samples every week. "Signs" is the
person who answers for the line.

### 14.1 China

| Item | Requirement | Basis | What we do | Signs |
|---|---|---|---|---|
| AI labels | Generated pictures, video or synthetic voice: label in the first frame, at an edge or corner, text height at least 5 % of the shorter side, at least 2 s; images labelled at an edge or corner; implicit labels never removed | CAC Measures for Labelling AI-Generated Synthetic Content, Art. 4 and 10 (in force 2025-09-01); GB 45438-2025 5.2 and 5.4 | "AI 生成" is burned into the first frame of every film; **the person who posts** ticks the platform's declaration: Douyin "内容由AI生成", Xiaohongshu AI declaration, Channels and WeChat articles, Bilibili creator declaration, Weibo content declaration, Kuaishou and Jike where offered; on Zhihu, which has no such function, the text says so (V2EX posts carry no generated content) | B per post; A weekly |
| AI-assisted text | Whether texts drafted by a model and rewritten by a person need a label | The Chinese labelling measures do not say so for rewritten text (grey zone) | We declare them where the copy file asks for it (for example `zh-xiaohongshu-08`); question 9 to counsel (14.6) | B; A |
| Render notice | "画面为三维渲染，产品处于开发阶段，外观与规格以实物为准" | Fact sheet; Advertising Law Art. 28 | End of every film; first picture or text of every post with a render | B |
| Absolute terms | No 最, 第一, 唯一, 顶级, 国家级 and the like | Advertising Law Art. 9(3); fines of CNY 200,000 to 1,000,000 under Art. 57 | `copy/build.py` and `plan/check.py` search for them | B |
| Data and quotations | True and sourced; only lines of film characters may be quoted, marked as a film scene | Advertising Law Art. 11 | No user numbers, reviews or test results anywhere | B |
| Ad marking | Paid creator work marked "广告" or with the platform's cooperation label; reviews with a purchase link marked "广告"; any paid promotion must be recognisable as an advertisement | Internet Advertising Measures Art. 9; Advertising Law Art. 14 | Paid creator work only through Pugongying, Huahuo, Xingtu; for our own boosts, the platform's marking is checked on a test note before D+2, and if absent the text carries "广告" | A |
| Endorsers | Must have used the product; never a child under ten | Advertising Law Art. 38 | No paid creators before G1; paid material follows section 10.3 | A |
| Likeness and voice | Written consent for any real person's name or likeness | Advertising Law Art. 33; Civil Code | All people in the films are fictional; no real photographs of people; names and messages in demos are fictional | A |
| Third-party marks | GBA only as a statement of part origin in body text, with the trademark line; never in titles, hashtags or bought keywords | Anti-Unfair Competition Law Art. 7 (in force 2025-10-15); Trademark Law (the new law with Art. 73 on indicative use is in force from 2027-01-01) | Paid material says "经典十字键", "原装导电胶按键" | B; A for paid |
| Foreign AI services | Naming a foreign generative-AI service not filed in China (Claude Code appears in our dev logs) | Legal advice needed | Until counsel answers, Chinese footage shows a generic agent name or blurs it; question 6 to counsel | A |
| Radio and certification | No sale, pre-sale, CMIIT or CCC marks before type approval | Radio Regulations Art. 44, 48, 78; MIIT Order 57 | No price, pre-sale or launch wording in China | A |
| Pre-sale, deposits, crowdfunding | Before certification | Same | Not in this plan; legal advice first | A and counsel |
| Children | Content addresses parents; the life cards collect nothing | Advertising Law; personal information rules (counsel to confirm) | The maker asks to leave out names, schools and addresses of children (section 8.3) | A |
| Music | Own compositions and public-domain melodies only | Copyright | All music is code in `studio/audio/score.py`; the main film's tune is "Ah ! vous dirai-je, maman" (France, 1761, public domain); no platform library music; score code and render records kept for any false claim | A |
| Key sounds | Never called recorded | Fact sheet | "按键声为后期制作" in the post text | B |
| Archive | Every published item kept for three years | Internet Advertising Measures Art. 13 | C's archive folder | C |

### 14.2 United States

| Item | Requirement | Basis | What we do | Signs |
|---|---|---|---|---|
| FCC notice | A device not yet authorised may be advertised only with the exact notice: "This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained." | 47 CFR 2.803(d)(2)(iii)(A), eCFR as of 2026-12-22 | On the landing page near the first screen, beside the form and in the footer; at the top of both READMEs (section 2.4); in the caption or first reply of every English post that shows or describes the device; inside every US-facing ad | C; wording confirmed by counsel |
| Conditional sales | Pre-orders and pledges need prominent disclosure that delivery depends on authorisation, that FCC rules do not address consumer protection, and the refund terms; no delivery before the grant | 47 CFR 2.803(d)(2)(i) | Only at gate K | A and counsel |
| Endorsements | Payment or free product disclosed clearly; reviewers really used the product | 16 CFR 255 | Section 9.3 | A |
| Reviews | No fake or misattributed reviews, including AI-written ones | 16 CFR 465 | We publish no "user reviews" at all | A |
| Synthetic performers | Advertisements with AI-generated people disclose it conspicuously | NY GBL 396-b, in force 2026-06-09 | "Contains AI-generated people" on every English item with generated people, organic or paid (tag AI people) | C |
| Commercial email | Valid postal address; unsubscribe honoured within 10 business days and working at least 30 days | CAN-SPAM, 15 U.S.C. 7704 | Footer of every mail | C |
| Children | The site is not directed to children; sign-up from 16 | COPPA (inferred not to apply) | Age in the consent line | A |
| Shipping times | Any stated shipping time needs a reasonable basis, with delay notices and refunds | 16 CFR 435 | No shipping time before G2 | A |

### 14.3 European Union and United Kingdom

| Item | Requirement | Basis | What we do | Signs |
|---|---|---|---|---|
| AI transparency | Deep fakes, including generated product pictures that may mislead about the product's appearance, disclosed clearly at first exposure; terms, URLs or documentation alone are not enough | AI Act Art. 50(4) and (5), applicable from 2026-08-02; Commission code of practice | "Contains AI-generated content" inside the picture; the scene films add that the card is generated | C |
| Personal data | Active, unticked consent; double opt-in; EU and UK representatives; no tracking pixels | GDPR Art. 7, 13, 27; CNIL deliberation 2026-042 | The site's form and privacy-notice skeleton; gate E | A and counsel |
| Radio | No placing on the market before conformity assessment; no CE or UKCA marks | RED 2014/53/EU Art. 9(2) | Footer notice | C |
| Price display | French and Spanish pages show a price including VAT, or none | Code de la consommation L.121-3; TRLGDCU Art. 20 | The site decides; social posts carry no price | A and counsel |
| Language | French pages entirely in French | Loi Toubon | The site | A (site owner) |
| Product safety and battery | GPSR responsible person; user-replaceable portable batteries from 2027-02-18 | GPSR; Battery Regulation Art. 11 | Before G2 | A and lab |

### 14.4 Music and sound (all regions)

All music is written as code in `studio/audio/score.py` and synthesised by us. The tune of the main film is "Ah ! vous dirai-je,
maman" (France, 1761, public domain); no recorded performance or arrangement by others is used, and no platform library music.
The score code and render records are kept to dispute any false Content ID match. Key sounds are computed in post-production and
described as such, never as recorded.

### 14.5 Platform rules

| Platform | Rule | What we do |
|---|---|---|
| YouTube | Realistic altered or synthetic content needs "AI use: Yes" at upload | Yes for the story films; No for the dev logs (real footage, no synthetic voice) and for "All the Way In" (render only) |
| TikTok | AI label for realistic AI content; "Your brand" for one's own product | Both on every post |
| Instagram | Realistic AI content must be labelled; unlabelled posts lose recommendation to non-followers (announced 2026-12-02) | Label on every post with generated pictures |
| Kickstarter | Working prototypes; no photorealistic renderings; AI use disclosed | Only after G1, with real photos and video |
| Hacker News | No generated text; no landing pages or fundraisers; no vote solicitation | The owner writes; the link is the board repository; the team does not upvote or comment |
| Hackaday.io | AI-generated content is deleted; all-render projects are distrusted | Real photos and CAD renders labelled as such; the owner writes |
| Reddit | Rules differ per community; first person, "I built this" | The owner posts after reading the sidebar, modmail first where asked, different text per community, one community a day at most |
| Product Hunt | Hardware and waitlisted products are not featured unless the software side is usable | Only at K, and only if the software qualifies |
| Xiaohongshu | Undeclared AI content is labelled and limited; accounts run by AI posting tools are banned (2026 notices, secondary) | A person posts from the brand account; declaration ticked |

### 14.6 Questions for counsel (sent by A on Thursday 31 December)

1. Privacy notice in English, French and Spanish, with the controller details and EU and UK representatives (gate E).
2. FCC notice: wording and placement in social posts, in owner-written community posts and in the READMEs.
3. Reservations or deposits before the campaign (conditional sales; EU distance contracts).
4. Nintendo marks: confirm the organic wording; confirm that paid placements abroad name no third-party mark.
5. Paid use of `ad-guangbo` in China (a boy of about ten hands the card to his grandfather).
6. Naming a foreign generative-AI service not filed in China (Claude Code appears on screen in the Chinese dev logs).
7. Whether the voice assistant makes ANet a generative-AI service provider that must file in China.
8. Whether our own boosts on Xiaohongshu and Channels need "广告" in the text if the platform does not mark them.
9. Whether texts drafted by a model and rewritten by a person need an AI label in China.

---

## 15. Asset map

Film ids follow SCHEMA: `<film>-<cut>-<lang>-<ratio>`. The live-scene ads are cut at 19 seconds (`studio/films/ad-*.json`);
Nan's Pie also has a 15-second vertical cut, and I Let Go Ages Ago runs 20. `cards-45` is the film Life Cards, `cards-01` to `-12` are posters. Poster ids come from each series' `posters.json`; the product series is `prod-key`, `prod-cross`, `prod-inside`,
`prod-board`, `prod-nine`, `prod-back`, `prod-size`, `prod-spec`. Paid use follows section 10.3.

| Asset | What it is | Main use | Channels | Paid China | Paid abroad | Notices |
|---|---|---|---|---|---|---|
| `save-60` | The main film "Save" | Premiere | All | No (1995 scene with game pads) | No (children) | AI, render; abroad AI people |
| `save-30`, `save-15` | Shorter cuts without the 1995 scene | Shorts; Chinese repeats; T1 | Shorts, Douyin, Channels, Weibo | Yes | No (children) | AI, render |
| `save-6` | One press of A | Teasers and bumpers | All | Yes | Yes | AI, render |
| `first-22` | "First Times" | Parents | Chinese channels; X, Instagram (organic) | No (a child uses the card) | No | AI, render |
| `slow-25` | "Take Your Time" | Grown children of older parents | Channels, Douyin, Xiaohongshu; X, YouTube | Yes (the child does not handle the card) | No (a child runs in at the door) | AI, render |
| `night-22` | "2 a.m." | Developers | Douyin, Bilibili, Jike; X, YouTube, Instagram | Yes | Yes | AI, render |
| `cards-45` | "Life Cards": six people read one card each | Opening of the life cards | Bilibili, Channels, Douyin; YouTube, Instagram, X, TikTok | Not used in ads (example stories) | Same | AI, render (end card) |
| `keys-21`; paid cut `keys-21ad` | "A Real Button" | Nostalgia | Xiaohongshu, Douyin, Bilibili, WeChat; X, TikTok; the paid cut for `zh-ads-05` and `en-ads-02` variant F | Only `keys-21ad` | Same | Render; trademark line when GBA is named; key sounds post-produced |
| `inside-30` | "All the Way In" | Developers | Bilibili, Douyin, Weibo; X, YouTube | Yes | Yes | Render |
| `colors-12` | "Nine Looks" | Looks | Xiaohongshu | Yes | Yes | Render |
| `pixel-21` | "Press A to Continue" | Everyone | Weibo; Shorts | Yes | Yes | AI (pixel scenes generated by a model), render (end card) |
| `ad-cundang-19` | "Save It, Sis" | Grown children | Douyin (organic) | No (1995 children with game pads) | — | AI, AI product |
| `ad-guangbo-19` | "Hold, Speak" | Older people | Channels, Kuaishou, Xiaohongshu still (organic) | After counsel (a boy of about ten hands over the card) | — | AI, AI product |
| `ad-shengao-19` | "The Door Frame" | Parents | Douyin (organic) | No (a girl of about six holds the card) | — | AI, AI product |
| `ad-manman-19` | "Take Your Time", scene | Older people and their children | Channels (organic) | No (a child of about six holds the card) | — | AI, AI product |
| `ad-daole-19` | "Say When You Get There", a father and his daughter | Older people and their children | Channels (D+16); `zh-ads-02` variant D | Yes (adults only) | — | AI, AI product |
| `ad-songshou-19` | "Already Let Go": a first bike ride, told to Grandma first | Parents | Douyin (D+38), Channels (D+47), organic | No (a girl of about six holds the card) | — | AI, AI product |
| `ad-diantou-19` | "A Nod From Me": a couple at night, a request from an agent | Developers and their families | Douyin (D+31); `zh-ads-04` variant B | Yes (adults only) | — | AI, AI product |
| `ad-saveit-19` | "Did You Save It?" | Adults abroad | TikTok (organic) | — | No (1995 children with game pads) | AI, AI product, AI people |
| `ad-nanpie-15`, `-19` | "Nan's Pie" | Adults abroad | TikTok; the 19-second landscape cut on YouTube (D+48) and X (D+51), organic | — | No (a boy of about ten records) | AI, AI product, AI people |
| `ad-getthere-19` | "When You Get There", a mother and her son | Adults abroad | T3 arm A; landscape on YouTube (D+27) | — | Yes (adults only) | AI, AI product, AI people |
| `ad-permission-19` | "Permission", the English "A Nod From Me" | Developers abroad | T3 arm B; TikTok (D+24), Shorts (D+38) | — | Yes (adults only) | AI, AI product, AI people |
| `ad-letgo-20` | "I Let Go Ages Ago": a father, a first bike ride, and Grandad hears it first | Parents abroad | TikTok (D+31), Instagram (D+36), organic | — | No (a girl of about six holds the card) | AI, AI product, AI people |
| `key-song` | Key visual "The half-sung song" | Premiere, campaign page, press kit | All | Yes (the granddaughter does not handle the card) | No (a child) | AI, render |
| `life-press-pair`, `life-press`, `life-night`, `life-recipe`, `life-father`, `life-window`, `life-evening` | Life pictures with one line, the card in frame | Covers and carousels | Xiaohongshu, WeChat; Instagram, X, LinkedIn | Yes, except `life-window` (made for a child's voice message) | Adults-only pictures only; check each | AI, render |
| `life-door`, `life-first-*`, `life-1995` | Life pictures without the product | Door frame, first times | Xiaohongshu, Weibo; Instagram | `life-door` yes; `life-first-*` and `life-1995` no | No | AI |
| `life-2003` | "So much went by, unsaved.": the empty save slot 3, without the product | The third of the slots 1 to 4; a set with `life-press-pair`, `life-1995` and `key-song` | Xiaohongshu, WeChat; Instagram | No (organic posts only) | No | AI |
| `world-*` | International life pictures with the exact card, adults only (checked 2026-12-24) | Instagram, X, LinkedIn, landing page | English only | — | Yes | AI, render, AI people |
| `cards-01` to `cards-12`, `cards-all` | Life cards | Weekly prompts | Xiaohongshu, Instagram, WeChat, X | No | No | AI (pixel scenes) |
| `cards-table` | Example cards and ANet Card on one wooden table | How writing and recording go together; picture for WeChat articles, way in to the life cards | WeChat, Xiaohongshu, Instagram, X | No (example stories) | No | AI (pixel scenes), render |
| `manual-01` to `-08` | The eight-page booklet (no generated pictures; text drafted with AI, declared) | Explaining that recordings are your own files | Xiaohongshu, WeChat | Yes | Yes | Render; AI declaration where the copy asks |
| `prod-*` | Product posters rendered from the design files | Developer channels; Hackaday as labelled CAD renders | Xiaohongshu, WeChat, Jike, V2EX, Weibo; X, GitHub | Yes, except posters whose text names GBA | Same | Render; trademark line where GBA is named |
| `thumb-*`, `wx-*`, `xhs-*` | Covers of films, articles and notes: Bilibili 4:3, YouTube 16:9, WeChat 2.35:1 and 1:1, Xiaohongshu 3:4 | Together with their film, article or note | Bilibili, YouTube, WeChat, Xiaohongshu | As the film | As the film | AI, render |
| `header-*`, `banner-*`, `avatar`, `og`, `github` | Account headers, channel banner, avatar, link preview, repository preview | All changed at once when the accounts are set up (D-21) | X, YouTube, Bilibili, GitHub, campaign page | Not used in ads | Not used in ads | AI, render |
| Real V3 photos and recordings | The previous-generation board | The only pictures for Hacker News, Hackaday, Reddit and V2EX, beside labelled renders | Dev logs, X, Hackaday, Reddit | Yes | Yes | "Previous-generation board" |

In English, every asset with generated people also carries the AI-people notice: all films except "A Real Button", "All the
Way In", "Nine Looks", "Press A to Continue" and "Life Cards", and every `key`, `life` and `world` picture.

---

## 16. Risks

| Risk | Likelihood | Impact | Early sign | Response | Owner |
|---|---|---|---|---|---|
| Campaign hours delay the sample | High | High | A's recorded hours above 20 in two consecutive weeks | Move drafting to B and C; apply the two-person cut to A's channels first; the dev logs stay | A |
| A linked page contradicts the fact sheet | Found on 2026-12-24 and corrected on the same day; one phrase in the firmware repository is open | High | Section 2.4 | Audit before the first post; C re-checks; G0 condition | A |
| The campaign page or landing page cannot be opened | Low | Medium | The daily check does not return 200 | Fallback text in each affected row; no link until live | A |
| The sample takes long and the echo runs dry | Medium | High | Two months without progress | The monthly rhythm rests on truthful dev logs and life cards; no empty teasers | A |
| Statements about the key parts | Medium | Medium | Questions about production units | Speak only of the prototype and the design; the supply of key parts is confirmed at the sample stage (fact sheet) | A |
| Backlash against AI imagery (developer communities; Instagram reach) | Medium | Medium | Comments | First-frame labels; real footage only in developer channels; the reply in 13.2 | C |
| Silent recording read as covert recording | Medium | High | Questions in comments or press | Never featured; every mention of recording says to tell people first | A |
| Trademark complaint | Low | High | Platform notice or letter | Wording discipline; counsel within 24 h | A |
| The privacy notice is not final by D-7, so the form stays closed | Medium | Medium | No confirmed notice by D-7 | The page says plainly that the list opens soon; calls to action on X and YouTube become "follow the progress" | A |
| Xiaohongshu crowdfunding | — | Medium | — | Not in this plan: its first round (applications reported open until 2027-01-05) asks for a working sample or test records (Appendix C) | A |
| github.io unreliable from mainland China | Unknown | Medium | B's test in week 1 | A mirror needs an ICP filing (weeks); meanwhile WeChat articles carry the content | B |
| Xiaohongshu limits notes with external links or redirects | Medium | Medium | Reach drops | No links or QR codes in notes | B |
| False Content ID match on the public-domain tune | Low | Low | Claim notice | Dispute with the score code and render records | C |
| Account security | Low | High | Unusual log-in | Two-factor authentication; password manager; hand-over list | C |
| Team load around the holiday | High | Medium | Reply backlog | Scheduling, rota, and if needed the two-person cut | A |

---

## 17. First-week checklist (28 December to 4 January)

Every task of all three people, with the file to use and the hours. Calendar items of these days are included; the full texts
are in the copy files named.

<!-- week1:start -->
| Day | Who | Task | With | Hours |
|---|---|---|---|---|
| Mon 28 Dec (D-21) | A | Settle: the date of D and the items of section 18 | this plan | A 1 |
| Mon 28 Dec (D-21) | A | Close the destination audit: change the one phrase in the documentation of the firmware repository, read the board website, both READMEs, the campaign page and the landing page once more, and sign | section 2.4 | A 1 |
| Mon 28 Dec (D-21) | C | Re-check the audit: open every destination, screenshot it, tick "destinations audited" in the archive sheet | section 2.4 | C 0.5 |
| Mon 28 Dec (D-21) | B | Chinese accounts: names, bios (zh-oneliner-01), professional account type, two-factor authentication, password manager; set the account picture and the header; find and screenshot each platform's AI declaration | zh-oneliner-01、avatar-en-1024x1024、header-bilibili-zh-2560x400 | B 2.5 |
| Mon 28 Dec (D-21) | C | International accounts: names, bios (en-oneliner-01), two-factor authentication; set the account picture and the headers; find YouTube "AI use", TikTok AI label and "Your brand", Instagram AI label; check the age and history of A's Reddit account | en-oneliner-01, avatar-en-1024x1024, header-x-en-1500x500, banner-youtube-en-2560x1440 | C 2 |
| Mon 28 Dec (D-21) | C | Set up the weekly report sheet, correction log and archive folder; record the D-21 baselines (followers per platform, GitHub stars and watchers) | section 12.5 | C 2 |
| Mon 28 Dec (D-21) | C drafts / A approves / C posts | 09:00 ET, GitHub: Discussions are open (condition: destinations audited, see section 2.4) | `en-github-01` | A 0.5, C 2 |
| Mon 28 Dec (D-21) | A dictates / B drafts / A finalises / B posts | 21:00 Beijing, WeChat official account: Founder letter (condition: destinations audited, see section 2.4) | `zh-gongzhonghao-04` | A 1.5, B 4.5 |
| Tue 29 Dec (D-20) | A | Take the four real photos of the V3 board, named as in the shot list below; check every board picture for en-x-03 for printed words | launch/media/v3/ | A 1 |
| Tue 29 Dec (D-20) | B | Post one private test per platform with a grid overlay to confirm the vertical safe zones | safe-zone overlay | B 1.5 |
| Tue 29 Dec (D-20) | B | Open the board website and GitHub on two mainland mobile networks and record whether they load and how long it takes; repeat for the campaign page once it is live | section 12.3 | B 0.5 |
| Tue 29 Dec (D-20) | A writes / C posts | 09:00 ET, X: How the board was drawn (condition: destinations audited, see section 2.4) | `en-x-03` | A 2, C 1 |
| Tue 29 Dec (D-20) | B | 20:00 Beijing, Xiaohongshu: Why a real button | `zh-xiaohongshu-06` | B 1.5 |
| Wed 30 Dec (D-19) | A | Walk through the campaign page /launch/ on a phone: open the card maker, make a card, save the picture; fix what fails on the same day, or use the fallback of each item | section 2.4 | A 0.5 |
| Wed 30 Dec (D-19) | C | Check that /launch/ and #cards return HTTP 200 and log the result; repeat daily | section 12.3 | C 0.25 |
| Wed 30 Dec (D-19) | A | Film the real approval for dev log 01: a coding-agent request on the V3 board, the D-pad leaves "Deny", A confirms, "Submitted" | phone, V3 board | A 2.5 |
| Wed 30 Dec (D-19) | A | Modmail r/esp32 and r/PrintedCircuitBoard to ask whether a showcase is welcome | — | A 0.5 |
| Wed 30 Dec (D-19) | B | Prepare the life-card launch: the twelve example cards in order; the fallback text if the maker is not live | zh-xiaohongshu-01、zh-weibo-06 | B 2 |
| Wed 30 Dec (D-19) | C | Prepare the week-1 life-card posts and pictures in English | en-instagram-08, en-x-11 | C 1 |
| Wed 30 Dec (D-19) | A | 12:00 Beijing, Jike: Asks hardware people to find mistakes in the board, with the repository link (condition: destinations audited, see section 2.4) | `zh-jike-03` | A 0.75 |
| Wed 30 Dec (D-19) | C drafts / A edits and posts | 16:00 ET, LinkedIn: There is no photograph yet | `en-linkedin-02` | A 0.5, C 1 |
| Thu 31 Dec (D-18) | A | Send counsel the list of questions (section 14.6) | section 14.6 | A 1 |
| Thu 31 Dec (D-18) | C | 09:00 ET, Instagram: Save 2026? (condition: card maker live; otherwise no address, only the opening date) | `en-instagram-08` | C 0.75 |
| Thu 31 Dec (D-18) | C | 09:00 ET, X: Save 2026? (condition: card maker live; otherwise no address, only the opening date) | `en-x-11` | C 0.75 |
| Thu 31 Dec (D-18) | B | 20:00 Beijing, Xiaohongshu: Life cards launch (condition: card maker live; otherwise no address, only the opening date) | `zh-xiaohongshu-01` | B 1.5 |
| Thu 31 Dec (D-18) | B | 21:00 Beijing, Weibo: Year-end post (condition: card maker live; otherwise no address, only the opening date) | `zh-weibo-06` | B 0.5 |
| Fri 1 Jan (D-17) | B | New Year's Day: check comments at 10:00 and 21:00 (counted in daily replies) | — | in the daily duties |
| Fri 1 Jan (D-17) | C (scheduled) | 09:00 ET, X: Life Cards (condition: card maker live; otherwise no address, only the opening date) | `en-x-20` | C 0.75 |
| Fri 1 Jan (D-17) | C (scheduled) | 12:00 ET, Instagram: What would yours say? (condition: card maker live; otherwise no address, only the opening date) | `en-instagram-20` | C 0.75 |
| Fri 1 Jan (D-17) | B (scheduled) | 18:00 Beijing, Bilibili: New Year's Day (condition: card maker live; otherwise no address, only the opening date) | `zh-bilibili-10` | B 0.75 |
| Sat 2 Jan (D-16) | B | Edit dev log 01 | A's footage | B 5.5 |
| Sat 2 Jan (D-16) | C | Cut the 25-second approval clip v3-approve-25 from A's footage, landscape and upright; English subtitles for dev log 01 | launch/media/v3/, en-x-12, en-youtube-05 | C 2.5 |
| Sat 2 Jan (D-16) | C | 10:00 ET, YouTube: Life Cards · Six people, one line each · ANet Card (condition: card maker live; otherwise no address, only the opening date) | `en-youtube-10` | C 1 |
| Sat 2 Jan (D-16) | B | 20:00 Beijing, WeChat Channels: Life Cards, vertical (condition: card maker live; otherwise no address, only the opening date) | `zh-shipinhao-08` | B 0.5 |
| Sun 3 Jan (D-15) | A | Review dev log 01: every frame real, no synthetic voice, the agent name handled as in section 14.1 | — | A 0.5 |
| Sun 3 Jan (D-15) | A | Export the schematic as a PDF from the editor (File, Export, PDF) and put it beside the six layer pictures, for the review post on Wednesday | launch/media/board/ | A 0.25 |
| Sun 3 Jan (D-15) | A | Write the Hackaday.io project page (posted on Monday) | real photos | A 3 |
| Sun 3 Jan (D-15) | C | 09:00 ET, TikTok: Which day would you put on a card? | `en-tiktok-04` | C 0.5 |
| Sun 3 Jan (D-15) | B | 20:00 Beijing, Xiaohongshu: The board as a picture | `zh-xiaohongshu-07` | B 1.5 |
| Mon 4 Jan (D-14) | C | First weekly report; 10:00 Beijing review with all three, 30 minutes | section 12.5 | in the daily duties |
| Mon 4 Jan (D-14) | A (C checks the photos) | 09:00 ET, Hackaday: Hackaday.io project page | owner writes | A 0.25, C 1 |
| Mon 4 Jan (D-14) | A / C | 10:00 ET, YouTube: Dev log 01: approving an AI agent on a card | `en-youtube-05` | C 0.5 |
| Mon 4 Jan (D-14) | A films / B edits / B posts | 18:00 Beijing, Bilibili: Dev log 01, 4-6 min of real footage | `zh-bilibili-05` | B 0.5 |
<!-- week1:end -->

**Shot list (A, 29 and 30 December).** Every picture is real and shows the previous V3 board; every caption says "previous
development board". The items in the last column can only be posted when the files are in `launch/media/v3/` under these names;
if one is missing, its items wait. A rendering never takes its place.

<!-- shots:start -->
| File name | Picture | Items that wait for it |
|---|---|---|
| `v3-01-board` | the V3 board from the front, daylight, no hands | Hackaday D-14, `zh-v2ex-01`, Hackaday D-7, `en-reddit-01`, `en-hackaday-01`, `zh-bilibili-06`, `en-youtube-06`, Reddit D+15 |
| `v3-02-ask-deny` | a request has arrived, Deny is selected | `zh-bilibili-05`, Hackaday D-14, `en-youtube-05`, `zh-v2ex-01`, `en-reddit-01`, `en-hackernews-01`, `en-hackaday-01`, Reddit D+15 |
| `v3-03-allow-sent` | Allow chosen, A pressed, the display says Submitted | `zh-bilibili-05`, Hackaday D-14, `en-youtube-05`, `en-reddit-01` |
| `v3-04-recording` | a short press of A, then hold: the recording page counts | Hackaday D-14 |
| `v3-approve-25` | the approval in one take: request, cross key leaves Deny, A, Submitted; cut to 25 s, landscape and upright | `zh-bilibili-05`, `en-youtube-05`, `en-x-12`, `en-hackernews-01`, Reddit D+8, `zh-bilibili-06`, `en-youtube-06` |
<!-- shots:end -->

Deadlines after week 1:

| By | What | Who |
|---|---|---|
| D-14 (Mon 4 Jan) | Landing page `/card/en/` live with the form closed; C checks HTTP 200 | A; C |
| D-14 | The real pictures are in `launch/media/v3/` under the names of the shot list; items whose picture is missing move back | A; C |
| D-7 (Mon 11 Jan) | Counsel's answers on questions 2, 6 and 8; without them, the defaults of section 14 stay | A |
| D+1 (Tue 19 Jan) | Boost marking tested on a test note on Xiaohongshu and Channels | B |
| D+5 (Sat 23 Jan) | Counsel's answer on `ad-guangbo` (question 5); without it, organic only | A |

---

## 18. To be settled before the start

| No. | Decision | Recommendation | Latest |
|---|---|---|---|
| D1 | Date of D | Monday 18 January 2027 | 28 Dec |
| D2 | Use of the campaign page and the landing page | Previews of both are live with this release; the owner confirms their content before the first post, and the form on `/card/` opens only at gate E | 28 Dec |
| D3 | Source parameters in the waiting list | Let the site store allow-listed utm_ values in `source` and name them in the privacy notice | D-7 |
| D4 | V3 boards for loans | Confirm how many are spare; if any, lend two or three to developer creators, marked as the previous generation | D-14 |
| D5 | Mirror in China | Depends on B's test in week 1; needs an ICP filing | D-14 |
| D6 | Paid use of `ad-guangbo` | Ask counsel; organic only until then | D+5 |
| D7 | Life-card AI label | Keep the maker as it is: every export carries the label and the AIGC record | D-18 |
| D8 | How to speak to children | Only through their parents: never address a child, and invite the family to make a card together (`zh-xiaohongshu-25`, `en-instagram-22`). The rules on advertising to children differ from place to place, one rule holds everywhere, and the product is not certified as a children's product (sections 3 and 14) | 28 Dec |

---

## Appendix A: the full calendar (generated from `calendar.json`; dates for D = 18 January 2027)

Columns: notices as in section 7. Times are local to the time zone shown.

<!-- calendar:start -->
| Day | Date | Time | Channel | Copy | Content | Assets | Who | Notices |
|---|---|---|---|---|---|---|---|---|
| D-21 | Dec 28 Mon | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-04` | Founder letter: why; what works today (firmware 0.6.2 on the V3 board); what does not exist yet (fourth-generation sample, certification, price in China); link to the open board. (condition: destinations audited, see section 2.4) | `wx-inside-zh-235x100` `wx-inside-zh-1x1` `prod-board-zh-16x9` | A dictates / B drafts / A finalises / B posts | render |
| D-21 | Dec 28 Mon | 09:00 ET | GitHub | `en-github-01` | Discussions are open: Refreshed README, social preview, Discussions opened with a welcome post: what to ask, what we answer. (condition: destinations audited, see section 2.4) | `prod-board-en-16x9` | C drafts / A approves / C posts | FCC, render |
| D-20 | Dec 29 Tue | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-06` | Why a real button: what the full set of keys is for, where the keys come from (Nintendo line in the text), volume parts undecided. No third-party mark in title or tags. | `xhs-06-keys-zh-3x4` `prod-key-zh-3x4` `prod-cross-zh-3x4` `keys-21-zh-3x4` | B | AI, trademark, render |
| D-20 | Dec 29 Tue | 09:00 ET | X | `en-x-03` | How the board was drawn: Eight posts: the board, 85.60 x 53.98 mm, four layers, one width per net class; pictures generated from the real design files. (condition: destinations audited, see section 2.4) | `prod-board-en-16x9` | A writes / C posts | FCC, render |
| D-19 | Dec 30 Wed | 12:00 Beijing | Jike | `zh-jike-03` | Asks hardware people to find mistakes in the board, with the repository link. (condition: destinations audited, see section 2.4) | `prod-board-zh-1x1` | A | render |
| D-19 | Dec 30 Wed | 16:00 ET | LinkedIn | `en-linkedin-02` | There is no photograph yet: Owner: there is no photograph of the card yet; every picture is a rendering or generated, and we will keep saying so. | `world-palm-en-1x1` | C drafts / A edits and posts | AI, AI people, FCC, render |
| D-18 | Dec 31 Thu | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-01` | Life cards launch: twelve example cards (marked as examples), week-1 prompt "save one card for 2026, even an ordinary day"; made on the page, kept on your own device. If the card maker is not live, the text says "the card maker opens on [date]" and gives no address. (condition: card maker live; otherwise no address, only the opening date) | `xhs-01-cards-zh-3x4` `cards-all-zh-3x4` `cards-01-zh-3x4` `cards-02-zh-3x4` `cards-03-zh-3x4` `cards-04-zh-3x4` `cards-05-zh-3x4` `cards-06-zh-3x4` `cards-07-zh-3x4` `cards-08-zh-3x4` `cards-09-zh-3x4` `cards-10-zh-3x4` `cards-11-zh-3x4` `cards-12-zh-3x4` | B | AI, render |
| D-18 | Dec 31 Thu | 21:00 Beijing | Weibo | `zh-weibo-06` | Year-end post: the pixel dialogue "Save? ▶Yes No", the 6-second key film, link to the life cards (no link, only the opening date, while the maker is not live). (condition: card maker live; otherwise no address, only the opening date) | `save-6-zh-16x9` `cards-12-zh-3x4` | B | AI, render |
| D-18 | Dec 31 Thu | 09:00 ET | Instagram | `en-instagram-08` | Save 2026?: Life cards week 1 carousel: the twelve example cards and the prompt. (condition: card maker live; otherwise no address, only the opening date) | `cards-06-en-3x4` `cards-all-en-3x4` | C | AI |
| D-18 | Dec 31 Thu | 09:00 ET | X | `en-x-11` | Save 2026?: Life cards week 1: save one card for 2026; an ordinary Tuesday is enough. (condition: card maker live; otherwise no address, only the opening date) | `cards-06-en-4x5` | C | AI |
| D-17 | Jan 1 Fri | 18:00 Beijing | Bilibili | `zh-bilibili-10` | New Year's Day: the film Life Cards, six people read one card each; the pinned comment asks for yours. (condition: card maker live; otherwise no address, only the opening date) | `thumb-cards-zh-4x3` `cards-45-zh-16x9` | B (scheduled) | AI, render |
| D-17 | Jan 1 Fri | 09:00 ET | X | `en-x-20` | Life Cards: New Year's Day: the film Life Cards, six people read one card each. (condition: card maker live; otherwise no address, only the opening date) | `cards-45-en-16x9` | C (scheduled) | AI, FCC, render |
| D-17 | Jan 1 Fri | 12:00 ET | Instagram | `en-instagram-20` | What would yours say?: Life Cards as a Reel. (condition: card maker live; otherwise no address, only the opening date) | `cards-45-en-9x16` | C (scheduled) | AI, FCC, render |
| D-16 | Jan 2 Sat | 20:00 Beijing | WeChat Channels | `zh-shipinhao-08` | Life Cards, vertical; the last card is an ordinary Tuesday in October 2026. (condition: card maker live; otherwise no address, only the opening date) | `cards-45-zh-9x16` | B | AI, render |
| D-16 | Jan 2 Sat | 10:00 ET | YouTube | `en-youtube-10` | Life Cards as a regular upload; "AI use": Yes. (condition: card maker live; otherwise no address, only the opening date) | `thumb-cards-en-16x9` `cards-45-en-16x9` | C | AI, FCC, render |
| D-15 | Jan 3 Sun | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-07` | The board as a picture: how to read a board and what is on it (renders of the design files). | `xhs-07-board-zh-3x4` `prod-board-zh-3x4` `prod-inside-zh-3x4` | B | render |
| D-15 | Jan 3 Sun | 09:00 ET | TikTok | `en-tiktok-04` | Which day would you put on a card?: Life Cards, vertical. | `cards-45-en-9x16` | C | AI, FCC, render |
| D-14 | Jan 4 Mon | 18:00 Beijing | Bilibili | `zh-bilibili-05` (gaps to fill) | Dev log 01, 4-6 min of real footage: the V3 board with firmware 0.6.2 receives a coding agent request, the D-pad moves off the default "Deny", A confirms, "Submitted"; high risk can only be denied; board files public. No synthetic voice. (needs the real pictures `v3-approve-25`, `v3-02-ask-deny`, `v3-03-allow-sent`; not posted without them) | — | A films / B edits / B posts | — |
| D-14 | Jan 4 Mon | 09:00 ET | Hackaday | owner writes | Hackaday.io project page: Project page: real V3 photos, project log 1, the fourth generation only as labelled CAD renders; no generated pictures; written by the owner. (needs the real pictures `v3-01-board`, `v3-02-ask-deny`, `v3-03-allow-sent`, `v3-04-recording`; not posted without them) | — | A (C checks the photos) | FCC, render |
| D-14 | Jan 4 Mon | 10:00 ET | YouTube | `en-youtube-05` (gaps to fill) | Dev log 01 with English subtitles (real footage, no synthetic voice; "AI use": No). (needs the real pictures `v3-approve-25`, `v3-02-ask-deny`, `v3-03-allow-sent`; not posted without them) | — | A / C | FCC |
| D-13 | Jan 5 Tue | 19:00 Beijing | Douyin | `zh-douyin-05` | Key film; part origin and the Nintendo line in the text, no third-party marks as tags; key sounds post-produced. | `keys-21-zh-9x16` | B | trademark, render |
| D-13 | Jan 5 Tue | 09:00 ET | X | `en-x-12` | It asks. You decide.: 25 s of real footage: a request arrives, the D-pad leaves "Deny", A confirms, "Submitted". (needs the real pictures `v3-approve-25`; not posted without them) | — | A / C | FCC |
| D-12 | Jan 6 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-13` | Life cards week 2: moving day; the pencil marks on the door frame stay behind. One example card, invitation. (condition: card maker live; otherwise no address, only the opening date) | `cards-06-zh-3x4` | B | AI |
| D-12 | Jan 6 Wed | 10:00 ET | Reddit | `en-reddit-02` (rewrite in your own words) | [Review Request] 4-layer ESP32-S3 board, 85.6 × 54 mm: audio, LiPo power path, 2.4 GHz antenna feed: Review request on r/PrintedCircuitBoard in the community's format; the owner in their own words. | — | A | FCC, render |
| D-12 | Jan 6 Wed | 12:00 ET | Instagram | `en-instagram-09` | Snow day: Life cards week 2: snow day. (condition: card maker live; otherwise no address, only the opening date) | `cards-08-en-4x5` | C | AI |
| D-11 | Jan 7 Thu | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-02` | Why a real button at all: a grandmother with floury hands and one key; where the keys come from, what is still open; trademark and render notes at the end. | `wx-keys-zh-235x100` `wx-keys-zh-1x1` `prod-key-zh-16x9` `keys-21-zh-16x9` `prod-cross-zh-1x1` `prod-inside-zh-4x5` | B writes / A reviews / B posts | AI, trademark, render |
| D-11 | Jan 7 Thu | 09:00 ET | Instagram | `en-instagram-05` | Small things count: Carousel of eight international scenes, the palm last. | `world-bread-en-4x5` `world-bicycle-en-4x5` `world-friends-en-4x5` `world-rain-en-4x5` `world-train-en-4x5` `world-night-en-4x5` `world-hands-en-4x5` `world-palm-en-4x5` | C | AI, AI people, FCC, render |
| D-11 | Jan 7 Thu | 09:00 ET | X | `en-x-09` | A real button: Key film; the trademark line follows as a reply. | `keys-21-en-16x9` | C | FCC, trademark, render |
| D-10 | Jan 8 Fri | 19:00 Beijing | Douyin | `zh-douyin-09` | Life Cards on Douyin; "AI-generated" declared. | `cards-45-zh-9x16` | B | AI, render |
| D-10 | Jan 8 Fri | 21:00 Beijing | Zhihu | `zh-zhihu-02` | Answer on how to design permission prompts for unattended coding agents: Deny selected by default, high risk deny-only, expiry counts as denial; interest disclosed at the top. | `night-22-zh-16x9` | B rewrites / A reviews | AI, render |
| D-9 | Jan 9 Sat | 10:00 Beijing | V2EX | `zh-v2ex-01` (rewrite in your own words) | "Share & create" node: a card for approving coding-agent requests, board files public. The draft must be rewritten by the owner in their own words; renders and real V3 photos only. (needs the real pictures `v3-02-ask-deny`, `v3-01-board`; not posted without them) | `prod-board-zh-16x9` | A (rewrites in their own words) | render |
| D-9 | Jan 9 Sat | 12:00 Beijing | Weibo | `zh-weibo-05` | The pixel film and one line on the approval rule. | `pixel-21-zh-16x9` | B | AI, render |
| D-8 | Jan 10 Sun | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-08` | Eight manual pages: power on, tap then hold A, WAV on the TF card, retrieval over the card's hotspot; organising needs a network service. | `manual-01-zh-3x4` `manual-02-zh-3x4` `manual-03-zh-3x4` `manual-04-zh-3x4` `manual-05-zh-3x4` `manual-06-zh-3x4` `manual-07-zh-3x4` `manual-08-zh-3x4` | B | render |
| D-8 | Jan 10 Sun | 09:00 ET | TikTok | `en-tiktok-02` | Some things deserve a real button: Key film; "Your brand" disclosure; the trademark line stays in the caption. | `keys-21-en-9x16` | C | FCC, trademark, render |
| D-8 | Jan 10 Sun | 10:00 ET | YouTube | `en-youtube-04` | All the Way In · What is inside ANet Card · 3D rendering: "All the Way In"; "AI use": No; render notice kept. | `thumb-inside-en-16x9` `inside-30-en-16x9` | C | FCC, render |
| D-7 | Jan 11 Mon | 18:00 Beijing | Bilibili | `zh-bilibili-04` | "A Real Button", 21 s; description: part origin, OpenTendo-AGB, volume parts undecided, key sounds post-produced; no third-party marks as tags. | `thumb-keys-zh-4x3` `keys-21-zh-16x9` `prod-key-zh-4x5` | B | AI, trademark, render |
| D-7 | Jan 11 Mon | 09:00 ET | Hackaday | owner writes | Log 2: the key contact geometry: Project log 2: contact geometry of the keys, after OpenTendo-AGB. (needs the real pictures `v3-01-board`; not posted without them) | — | A | FCC, trademark, render |
| D-6 | Jan 12 Tue | 19:00 Beijing | Douyin | `zh-douyin-06` | "All the Way In": size, four-layer board, four screws; files on GitHub. | `inside-30-zh-9x16` | B | render |
| D-6 | Jan 12 Tue | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-14` | Life cards week 3: the back seat of a father's bicycle. (condition: card maker live; otherwise no address, only the opening date) | `cards-03-zh-3x4` | B | AI |
| D-6 | Jan 12 Tue | 09:00 ET | X | `en-x-08` | Care, all the way in: Exploded-view film; repository link in a reply. | `inside-30-en-16x9` | C | FCC, render |
| D-5 | Jan 13 Wed | 12:00 Beijing | Weibo | `zh-weibo-04` | "All the Way In" on Weibo; states that battery life and weight are not measured. | `inside-30-zh-16x9` `prod-board-zh-1x1` | B | render |
| D-5 | Jan 13 Wed | 10:00 ET | Reddit | `en-reddit-01` (rewrite in your own words) | I built a small ESP32 terminal that shows my coding agents’ permission requests, with Deny selected by default: Showcase on r/esp32 from the owner's account, moderators asked first. (condition: moderator permission received) (needs the real pictures `v3-02-ask-deny`, `v3-03-allow-sent`, `v3-01-board`; not posted without them) | — | A | FCC, render |
| D-5 | Jan 13 Wed | 12:00 ET | Instagram | `en-instagram-10` | Our first computer: Life cards week 3: our first computer. (condition: card maker live; otherwise no address, only the opening date) | `cards-11-en-4x5` | C | AI |
| D-4 | Jan 14 Thu | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-05` | Three steps: choose a scene, write a title, a date and one line, save the 3:4 or the 9:16 picture; the card is made in the browser and never uploaded; every picture carries the "AI-generated" label; no child's full name, school or address. (condition: card maker live; otherwise no address, only the opening date) | `wx-cards-zh-235x100` `wx-cards-zh-1x1` `cards-all-zh-1x1` `cards-table-zh-16x9` | B writes / A reviews | AI, render |
| D-4 | Jan 14 Thu | 09:00 ET | Instagram | `en-instagram-04` | The same door frame: Carousel of three: the door frame pair, the two presses, the A key. | `life-door-en-4x5` `life-press-pair-en-4x5` `life-press-en-4x5` | C | AI, AI people, FCC, render |
| D-3 | Jan 15 Fri | 18:00 Beijing | Bilibili | `zh-bilibili-02` | "All the Way In", 30 s; description lists works today / designed / to be measured. No AI declaration; render notice in the description. | `thumb-inside-zh-4x3` `inside-30-zh-16x9` `prod-board-zh-4x5` | B | render |
| D-3 | Jan 15 Fri | 20:00 Beijing | WeChat Channels | `zh-shipinhao-05` | 6-second teaser: A goes down, lights fill. Premiere time only, no product date. | `save-6-zh-9x16` | B | AI, render |
| D-3 | Jan 15 Fri | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-09` | Pencil marks on the door frame before repainting: photograph, trace, measure, tell. | `life-door-zh-3x4` | B | AI |
| D-3 | Jan 15 Fri | 09:00 ET | X | `en-x-13` | Monday: Teaser: Monday, a film about a song that took thirty-eight years to finish. | `save-6-en-16x9` | C | AI, AI people, FCC, render |
| D-3 | Jan 15 Fri | 16:00 ET | YouTube Shorts | `en-shorts-02` | Press A to continue: The pixel film "Press A to Continue". | `pixel-21-en-9x16` | C | AI, FCC, render |
| D-1 | Jan 17 Sun | 12:00 Beijing | Weibo | `zh-weibo-03` | Two door frames side by side, 1988 and today; photograph them and tell them before repainting. | `life-door-zh-16x9` `cards-06-zh-3x4` | B | AI |
| D | Jan 18 Mon | 07:30 Beijing | WeChat official account | `zh-gongzhonghao-01` | The story behind "Save": why this song, how it was made (generated people and rooms, the card rendered from design data, music written as code), the film at the end. | `wx-save-zh-235x100` `wx-save-zh-1x1` `key-song-zh-16x9` `save-60-zh-16x9` `life-press-pair-zh-1x1` `life-1995-zh-1x1` `life-2003-zh-1x1` `life-evening-zh-1x1` | B posts / A reviews | AI, render |
| D | Jan 18 Mon | 12:00 Beijing | Bilibili | `zh-bilibili-01` | Premiere of the 60-second film; method and declarations in the description; pinned comment links dev log 01. | `thumb-save-zh-4x3` `save-60-zh-16x9` `key-song-zh-4x5` | B | AI, render |
| D | Jan 18 Mon | 12:00 Beijing | WeChat Channels | `zh-shipinhao-01` | Vertical main film; copy written for people arriving from family chats: "Is the old tape still at home?" | `save-60-zh-9x16` | B | AI, render |
| D | Jan 18 Mon | 12:30 Beijing | Weibo | `zh-weibo-01` | Landscape film premiere. | `save-60-zh-16x9` | B | AI, render |
| D | Jan 18 Mon | 19:00 Beijing | Douyin | `zh-douyin-01` | Vertical main film; "AI-generated" declared. | `save-60-zh-9x16` | B | AI, render |
| D | Jan 18 Mon | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-12` | "In 1988 I forgot the rest of the song": first line says it is a film; how to digitise an old tape. | `xhs-12-save-zh-3x4` `key-song-zh-3x4` `life-press-pair-zh-3x4` `save-60-zh-3x4` | B | AI, render |
| D | Jan 18 Mon | 09:00 ET | X | `en-x-01` | Save: The film; the link in a reply to our own post. | `save-60-en-16x9` | C | AI, AI people, FCC, render |
| D | Jan 18 Mon | 10:00 ET | YouTube | `en-youtube-01` | Save · A song left half-sung in 1988 · ANet Card: Premiere; "AI use": Yes; chapters; English SRT. (condition: landing page live; otherwise no link) | `thumb-save-en-16x9` `save-60-en-16x9` | C | AI, AI people, FCC, render |
| D | Jan 18 Mon | 12:00 ET | Instagram | `en-instagram-03` | The half-sung song: The key visual; AI label on. | `key-song-en-4x5` | C | AI, AI people, FCC, render |
| D+1 | Jan 19 Tue | 09:00 Beijing | Press | `zh-press-01` | Chinese press note and kit: the owner sends it personally to a few technology and design editors, each picture labelled as render or generated; no quotes; never to Hackaday. | `prod-size-zh-16x9` `prod-board-zh-16x9` `prod-spec-zh-16x9` `prod-inside-zh-16x9` `key-song-zh-16x9` `save-60-zh-16x9` | B drafts / A sends in person | AI, trademark, render |
| D+1 | Jan 19 Tue | 12:00 Beijing | Jike | `zh-jike-01` | The rule of the films: people may be generated, the product is always rendered from design data. | `key-song-zh-1x1` `prod-key-zh-1x1` | B | AI, render |
| D+1 | Jan 19 Tue | 08:00 PT | Hacker News | `en-hackernews-01` (rewrite in your own words) | Show HN: The library gives points only; the owner writes and answers every comment personally; links the board repository, never the waiting list. The FCC notice stands at the top of the linked README and as the last line of the post. (needs the real pictures `v3-02-ask-deny`, `v3-approve-25`; not posted without them) | — | A | FCC, render |
| D+1 | Jan 19 Tue | 12:00 ET | X | `en-x-02` | How the film was made: Nine posts: the story, and an honest note on which parts are real. Posts 6 and 8 stay. | `save-60-en-16x9` `life-press-pair-en-16x9` | C | AI, AI people, FCC, render |
| D+2 | Jan 20 Wed | 19:00 Beijing | Douyin | `zh-douyin-04` | "2 a.m.": rests on "Deny", right to "Allow", A confirms. | `night-22-zh-9x16` | B | AI, render |
| D+2 | Jan 20 Wed | 20:00 Beijing | Xiaohongshu (paid) | `zh-xiaohongshu-12` | Boost only the note with pictures, not the 60-second film (its 1995 scene shows game pads), and only if its 48-hour interaction rate is at least 3 %; cap CNY 600. Before boosting, a test note shows whether the platform marks it as an ad; if not, the text carries "广告". (condition: interaction rate at least 3 % after 48 h) | `key-song-zh-3x4` `life-press-pair-zh-3x4` | B | AI, render |
| D+2 | Jan 20 Wed | 21:00 Beijing | Jike | `zh-jike-02` | The three approval rules; asks how others set rules for their agents. | `night-22-zh-1x1` | B | AI, render |
| D+2 | Jan 20 Wed | 09:00 ET | Hackaday | `en-hackaday-01` (rewrite in your own words) | Tip to Hackaday: The library gives points; the owner writes to tips@hackaday.com, linking the project page. (needs the real pictures `v3-01-board`, `v3-02-ask-deny`; not posted without them) | — | A | FCC, trademark, render |
| D+2 | Jan 20 Wed | 09:00 ET | X | `en-x-05` | 2 a.m.: "2 a.m." with SRT; link in a reply. (condition: landing page live; otherwise no link) | `night-22-en-16x9` | C | AI, AI people, FCC, render |
| D+2 | Jan 20 Wed | 12:00 ET | Instagram | `en-instagram-11` | Dad's tape for the drive: Life cards week 4: Dad's tape for the drive. (condition: card maker live; otherwise no address, only the opening date) | `cards-02-en-4x5` | C | AI |
| D+3 | Jan 21 Thu | 18:00 Beijing | Bilibili | `zh-bilibili-03` | "2 a.m."; pinned comment lists the approval rules. | `thumb-night-zh-4x3` `night-22-zh-16x9` `life-night-zh-4x5` | B | AI, render |
| D+3 | Jan 21 Thu | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-15` | Life cards week 4: a summer night of childhood. (condition: card maker live; otherwise no address, only the opening date) | `cards-05-zh-3x4` | B | AI |
| D+3 | Jan 21 Thu | 09:00 ET | Instagram | `en-instagram-02` | 2 a.m.: As a Reel. | `night-22-en-9x16` | C | AI, AI people, FCC, render |
| D+4 | Jan 22 Fri | 21:00 Beijing | Zhihu | `zh-zhihu-03` | Board files CC BY-SA 4.0, tools Apache-2.0; licence of new firmware code undecided (not called open source); what is still to be measured. | `prod-board-zh-16x9` | B drafts / A approves | render |
| D+4 | Jan 22 Fri | 16:00 ET | YouTube Shorts | `en-shorts-01` | She forgot the end of the song in 1988: The 30-second vertical cut; "AI use": Yes. | `save-30-en-9x16` | C | AI, AI people, FCC, render |
| D+5 | Jan 23 Sat | 20:00 Beijing | WeChat Channels | `zh-shipinhao-02` | Grandma tells the braised pork; organising needs a network service. | `slow-25-zh-9x16` | B | AI, render |
| D+6 | Jan 24 Sun | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-04` | Grandma's braised pork has no grams: record at the stove, ask about heat and timing, not weights. | `xhs-04-pork-zh-3x4` `life-recipe-zh-3x4` `slow-25-zh-3x4` | B | AI, render |
| D+6 | Jan 24 Sun | 09:00 ET | TikTok | `en-tiktok-03` | Did you save it?: Scene film (the card is generated, marked). It opens in 1995 on two children holding game pads, so organic only, never paid. | `ad-saveit-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+6 | Jan 24 Sun | 10:00 ET | YouTube | `en-youtube-02` | 2 a.m. · An agent asks before it deploys · ANet Card: "2 a.m." as a regular upload. (condition: landing page live; otherwise no link) | `thumb-night-en-16x9` `night-22-en-16x9` | C | AI, AI people, FCC, render |
| D+7 | Jan 25 Mon | 19:00 Beijing | Douyin | `zh-douyin-03` | "Take your time" on Douyin. | `slow-25-zh-9x16` | B | AI, render |
| D+7 | Jan 25 Mon | 20:00 Beijing | WeChat Channels (paid) | `zh-shipinhao-02` | Boost "Take your time" (posted D+5) with WeChat beans, cap CNY 1,000; ad marking checked as for B1. | `slow-25-zh-9x16` | B | AI, render |
| D+8 | Jan 26 Tue | 19:00 Beijing | Douyin (paid) | `zh-ads-01` | T1: the same "Save" 30 s film, only headline and text differ (arm A); same targeting, budget and window. | `save-30-zh-9x16` | B | AI, render |
| D+8 | Jan 26 Tue | 19:00 Beijing | Douyin (paid) | `zh-ads-01` | T1 arm B. | `save-30-zh-9x16` | B | AI, render |
| D+8 | Jan 26 Tue | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-05` | 2 a.m., who is the build agent waiting for: the approval page copied from firmware 0.6.2. | `xhs-05-night-zh-3x4` `life-night-zh-3x4` `night-22-zh-3x4` | B | AI, render |
| D+8 | Jan 26 Tue | 09:00 ET | X | `en-x-04` | Some things deserve a real button: Nine posts: why keys, what they are for; post 8, the trademark line, directly after post 7. (condition: landing page live; otherwise no link) | `night-22-en-16x9` `life-press-en-16x9` | C | AI, AI people, FCC, trademark, render |
| D+8 | Jan 26 Tue | 10:00 ET | Reddit | owner writes | r/ClaudeAI: approving agent requests on a card: In the designated thread or with moderator permission; first person. (condition: moderator permission or designated thread) (needs the real pictures `v3-approve-25`; not posted without them) | — | A | FCC |
| D+8 | Jan 26 Tue | 12:00 ET | Instagram (paid) | `en-ads-01` | T3 arm A: variant D text with "When You Get There": Meta A/B test T3, arm A: the family story. The text of en-ads-01 variant D with "When You Get There", a film in which only adults appear; AI, synthetic-performer and FCC notices. (condition: waiting list open and UTM capture live) | `ad-getthere-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+8 | Jan 26 Tue | 12:00 ET | Instagram (paid) | `en-ads-02` | T3 arm B: variant E with "Permission": Meta A/B test T3, arm B: agent approval. The text of en-ads-02 variant E with "Permission" (adults only), so that both arms are scene films. (condition: waiting list open and UTM capture live) | `ad-permission-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+9 | Jan 27 Wed | 19:00 Beijing | Kuaishou | `zh-kuaishou-01` | The same scene on Kuaishou. Organic only. | `ad-guangbo-19-zh-9x16` | B | AI, AI product, render |
| D+9 | Jan 27 Wed | 20:00 Beijing | WeChat Channels | `zh-shipinhao-03` | A grandson teaches "hold, speak, let go" (the card is generated, marked). Organic only. | `ad-guangbo-19-zh-9x16` | B | AI, AI product, render |
| D+9 | Jan 27 Wed | 09:00 ET | Press | `en-press-01` (gaps to fill) | Press kit page live; the owner writes five personal notes to editors with the kit; never to Hackaday. (condition: landing page live; otherwise no link) | `prod-size-en-16x9` `prod-board-en-16x9` `prod-spec-en-16x9` `key-song-en-16x9` `life-night-en-16x9` `save-60-en-16x9` | C drafts / A sends | AI, AI people, FCC, trademark, render |
| D+9 | Jan 27 Wed | 09:00 ET | X | `en-x-07` | Take your time: "Take your time"; the second sentence is the honest limit and stays. (condition: landing page live; otherwise no link) | `slow-25-en-16x9` | C | AI, AI people, FCC, render |
| D+9 | Jan 27 Wed | 12:00 ET | Instagram | `en-instagram-12` | Nan's handwriting: Life cards week 5: Nan's handwriting. (condition: card maker live; otherwise no address, only the opening date) | `cards-03-en-4x5` | C | AI |
| D+9 | Jan 27 Wed | 16:00 ET | LinkedIn | `en-linkedin-01` | Where should an agent ask?: Owner: where an agent's question should land; link in the first comment. (condition: landing page live; otherwise no link) | `life-night-en-1x1` | C drafts / A edits and posts | AI, AI people, FCC, render |
| D+10 | Jan 28 Thu | 18:00 Beijing | Bilibili | `zh-bilibili-06` (gaps to fill) | Real footage: ANet Inbox delivers a request, the screen wakes, light and vibration; expiry means denial; the first valid answer of several devices wins. (needs the real pictures `v3-approve-25`, `v3-01-board`; not posted without them) | — | A films / B edits / B posts | — |
| D+10 | Jan 28 Thu | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-16` | Life cards week 5: the dish only one person in the family can make. (condition: card maker live; otherwise no address, only the opening date) | `cards-02-zh-3x4` | B | AI |
| D+10 | Jan 28 Thu | 09:00 ET | Instagram | `en-instagram-07` | Grandma's braised pork: Carousel of two; the honest limit in the third paragraph stays. | `life-recipe-en-4x5` `life-father-en-4x5` | C | AI, AI people, FCC, render |
| D+10 | Jan 28 Thu | 10:00 ET | Reddit | `en-reddit-03` (rewrite in your own words) | Recording a recipe as it’s told: a few things that help: Only where the sidebar allows: value first, no product link, no product name unless asked. (condition: rules checked) | — | A | — |
| D+11 | Jan 29 Fri | 07:30 Beijing | WeChat official account | `zh-gongzhonghao-03` | Twelve questions to ask your parents: a phone will do; tell them you are recording. The product appears once. | `wx-slow-zh-235x100` `wx-slow-zh-1x1` `life-father-zh-16x9` `manual-05-zh-3x4` | B posts / A reviews | AI, render |
| D+11 | Jan 29 Fri | 21:00 Beijing | Zhihu | `zh-zhihu-01` | Answer on keeping parents' voices for decades: what to record, with what, which format, where, how to find it again; interest disclosed first. | — | B rewrites / A reviews | — |
| D+12 | Jan 30 Sat | 19:00 Beijing | Douyin | `zh-douyin-08` | 1995 the brother shouts "Save it", today he whispers it (the card is generated, marked). | `ad-cundang-19-zh-9x16` | B | AI, AI product, render |
| D+12 | Jan 30 Sat | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-02` | Recording Dad: do not start with the big questions; a list of small ones for the dinner table. | `xhs-02-father-zh-3x4` `life-father-zh-3x4` `life-press-pair-zh-3x4` | B | AI, render |
| D+13 | Jan 31 Sun | 12:00 Beijing | Weibo | `zh-weibo-02` | A child's first whole sentence; "First Times". | `first-22-zh-16x9` | B | AI, render |
| D+13 | Jan 31 Sun | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-11` | Teaching parents something new: teach one key; methods that work with any device (picture: a frame of the scene film; the card in it is generated). | `ad-guangbo-19-zh-3x4` | B | AI, AI product, render |
| D+13 | Jan 31 Sun | 09:00 ET | TikTok | `en-tiktok-01` | Nan's pie: Scene film, organic only. | `ad-nanpie-15-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+13 | Jan 31 Sun | 10:00 ET | Instagram | `en-instagram-22` | With your child: a card for a grandparent: For parents: half an hour on a Sunday, a card for a grandparent made together. (condition: card maker live; otherwise no address, only the opening date) | `cards-09-en-4x5` | C | AI |
| D+13 | Jan 31 Sun | 10:00 ET | YouTube | `en-youtube-06` (gaps to fill) | Dev log 02 with English subtitles. (needs the real pictures `v3-approve-25`, `v3-01-board`; not posted without them) | — | A / C | FCC |
| D+14 | Feb 1 Mon | 19:00 Beijing | Douyin | `zh-douyin-02` | "First times" on Douyin. Organic only. | `first-22-zh-9x16` | B | AI, render |
| D+14 | Feb 1 Mon | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-03` | A child's first time comes before you find the phone: keep the exact words, a date and who was there. | `xhs-03-first-zh-3x4` `life-first-bike-zh-3x4` `life-first-tooth-zh-3x4` `life-first-lace-zh-3x4` `life-first-snow-zh-3x4` `life-window-zh-3x4` | B | AI, render |
| D+15 | Feb 2 Tue | 19:00 Beijing | Douyin | `zh-douyin-07` | The door-frame scene (card generated, marked). Organic only. | `ad-shengao-19-zh-9x16` | B | AI, AI product, render |
| D+15 | Feb 2 Tue | 19:00 Beijing | Kuaishou | `zh-kuaishou-02` | "First times" on Kuaishou. Organic only. | `first-22-zh-9x16` | B | AI, render |
| D+15 | Feb 2 Tue | 09:00 ET | X | `en-x-14` | What it does not do (yet): Honest list: no offline speech, no battery figures, no NFC tap, no hosted speech service, English speech in development. (condition: landing page live; otherwise no link) | — | A / C | FCC |
| D+15 | Feb 2 Tue | 10:00 ET | Reddit | owner writes | r/cyberdeck: a card-sized terminal: Owner; read the sidebar first; first person; real photos first. (condition: rules checked) (needs the real pictures `v3-01-board`, `v3-02-ask-deny`; not posted without them) | — | A | FCC |
| D+16 | Feb 3 Wed | 20:00 Beijing | WeChat Channels | `zh-shipinhao-07` | Spring Festival travel: the scene film "Say When You Get There": the card handed over on the platform, a voice message on arrival (the card is generated, marked). Adults only, so cleared for paid use. | `ad-daole-19-zh-9x16` | B | AI, AI product, render |
| D+16 | Feb 3 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-17` | Life cards week 6: the train home. (condition: card maker live; otherwise no address, only the opening date) | `cards-11-zh-3x4` | B | AI |
| D+16 | Feb 3 Wed | 09:00 ET | X | `en-x-06` | First times: "First Times"; the two quoted lines are the film's characters. Organic only. (condition: landing page live; otherwise no link) | `first-22-en-16x9` | C | AI, AI people, FCC, render |
| D+16 | Feb 3 Wed | 12:00 ET | Instagram | `en-instagram-13` | The power cut: Life cards week 6: the power cut. (condition: card maker live; otherwise no address, only the opening date) | `cards-04-en-4x5` | C | AI |
| D+17 | Feb 4 Thu | 20:00 Beijing | WeChat Channels | `zh-shipinhao-04` | The stove scene (card generated, marked). Organic only. | `ad-manman-19-zh-9x16` | B | AI, AI product, render |
| D+17 | Feb 4 Thu | 09:00 ET | Instagram | `en-instagram-06` | First times: Carousel of five: four firsts and the window sill. Organic only. | `life-first-bike-en-4x5` `life-first-tooth-en-4x5` `life-first-lace-en-4x5` `life-first-snow-en-4x5` `life-window-en-4x5` | C | AI, AI people, FCC, render |
| D+18 | Feb 5 Fri | 17:00 Beijing | Douyin | `zh-douyin-12` | New Year's Eve: four lines written for the evening, with the 30-second cut of "Save". | `save-30-zh-9x16` | B (scheduled) | AI, render |
| D+18 | Feb 5 Fri | 17:00 Beijing | WeChat Channels | `zh-shipinhao-06` | New Year's Eve. "Save" in 30 s; one line: "Tonight, remember to save." | `save-30-zh-9x16` | B (scheduled) | AI, render |
| D+18 | Feb 5 Fri | 17:00 Beijing | Weibo | `zh-weibo-07` | New Year's Eve on Weibo. | `save-30-zh-16x9` | B (scheduled) | AI, render |
| D+18 | Feb 5 Fri | 09:00 ET | X | `en-x-15` | Lunar New Year: The team is with family until 14 February; replies will be slower. The cards. | `cards-all-en-1x1` | C | AI |
| D+19 | Feb 6 Sat | 10:00 Beijing | Xiaohongshu | `zh-xiaohongshu-18` | If at least six makers agreed in writing: their cards with credit; otherwise the team's example cards, marked as examples. (condition: at least six makers agreed; otherwise example cards) | `cards-all-zh-3x4` | B (scheduled) | AI |
| D+20 | Feb 7 Sun | 10:00 Beijing | Xiaohongshu | `zh-xiaohongshu-25` | For parents: make a card for the grandparents together with the child; the child talks, the adult types. (condition: card maker live; otherwise no address, only the opening date) | `cards-12-zh-3x4` | B (scheduled) | AI |
| D+20 | Feb 7 Sun | 10:00 ET | YouTube | `en-youtube-03` | Take Your Time · A recipe never written down · ANet Card: "Take your time", Chinese voice with English subtitles. (condition: landing page live; otherwise no link) | `thumb-slow-en-16x9` `slow-25-en-16x9` | C | AI, AI people, FCC, render |
| D+23 | Feb 10 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-19` | Life cards week 7: an old thing found over the holiday. (condition: card maker live; otherwise no address, only the opening date) | `cards-10-zh-3x4` | B | AI |
| D+23 | Feb 10 Wed | 12:00 ET | Instagram | `en-instagram-14` | The day I left: Life cards week 7: the day I left. (condition: card maker live; otherwise no address, only the opening date) | `cards-12-en-4x5` | C | AI |
| D+24 | Feb 11 Thu | 09:00 ET | Instagram | `en-instagram-01` | First times: As a Reel; organic only. | `first-22-en-9x16` | C | AI, AI people, FCC, render |
| D+24 | Feb 11 Thu | 09:00 ET | TikTok | `en-tiktok-06` | Who is it?: Scene film "Permission": two in the morning, a request from an agent (card generated, marked). Adults only. | `ad-permission-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+25 | Feb 12 Fri | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-10` | One body, six prints: why the eleven styles are split this way (all renders). | `prod-nine-zh-3x4` `prod-back-zh-3x4` `colors-12-zh-3x4` | B (scheduled) | render |
| D+27 | Feb 14 Sun | 10:00 ET | YouTube | `en-youtube-11` | When You Get There · A voice message home · ANet Card: "When You Get There", landscape. Adults only. (condition: landing page live; otherwise no link) | `thumb-getthere-en-16x9` `ad-getthere-19-en-16x9` | C | AI, AI people, AI product, FCC, render |
| D+28 | Feb 15 Mon | 10:00 Beijing | V2EX | `zh-v2ex-02` (rewrite in your own words) | Asks what people think of a store-only switch: today's behaviour and limits first, a question, no promise. | — | A (rewrites in their own words) | — |
| D+28 | Feb 15 Mon | 09:00 ET | Hackaday | owner writes | Log 3: where we are: Project log 3: status. | — | A | FCC |
| D+29 | Feb 16 Tue | 18:00 Beijing | Bilibili | `zh-bilibili-07` (gaps to fill) | The real V3 board beside the fourth-generation design; four screws; STEP and STL public. | `thumb-inside-zh-4x3` `inside-30-zh-16x9` | A films / B edits / B posts | render |
| D+30 | Feb 17 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-20` | Life cards week 8: the first pay. (condition: card maker live; otherwise no address, only the opening date) | `cards-08-zh-3x4` | B | AI |
| D+30 | Feb 17 Wed | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-06` (gaps to fill) | Monthly status: sample, certification, corrections of last month (if any), next month; no date promises. | `wx-inside-zh-235x100` `wx-inside-zh-1x1` | A writes / B posts | render |
| D+30 | Feb 17 Wed | 21:30 Beijing | Weibo | `zh-weibo-08` (gaps to fill) | Summary of the monthly status, link to the article. | — | B | — |
| D+30 | Feb 17 Wed | 09:00 ET | Email | `en-email-02` (gaps to fill) | ANet Card, one month on: First monthly letter (plain text, no tracking): the owner fills in this month's facts; confirmed addresses only. (condition: waiting list open) | — | A writes / C sends | FCC, render |
| D+30 | Feb 17 Wed | 09:00 ET | GitHub | `en-github-02` (gaps to fill) | Status: January: Monthly status in Discussions. | — | A | FCC |
| D+30 | Feb 17 Wed | 09:00 ET | X | `en-x-16` (gaps to fill) | January status: Monthly status thread. | — | A / C | FCC |
| D+30 | Feb 17 Wed | 12:00 ET | Instagram | `en-instagram-15` | First pay packet: Life cards week 8: first pay packet. (condition: card maker live; otherwise no address, only the opening date) | `cards-05-en-4x5` | C | AI |
| D+31 | Feb 18 Thu | 19:00 Beijing | Douyin | `zh-douyin-10` | Scene film "A Nod From Me": a couple, two in the morning, a request from an agent (card generated, marked). Adults only, so cleared for paid use. | `ad-diantou-19-zh-9x16` | B | AI, AI product, render |
| D+31 | Feb 18 Thu | 09:00 ET | TikTok | `en-tiktok-05` | I let go ages ago: Scene film "I Let Go Ages Ago": a father, a first bike ride, and Grandad hears it first. Organic only. | `ad-letgo-20-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+34 | Feb 21 Sun | 10:00 ET | YouTube | `en-youtube-07` (gaps to fill) | Dev log 03 with English subtitles. | `thumb-inside-en-16x9` `inside-30-en-16x9` | A / C | FCC, render |
| D+35 | Feb 22 Mon | 19:00 Beijing | Douyin | `zh-douyin-01` | "Save" 30 s again, only the cover changed (one variable). | `save-30-zh-9x16` | B | AI, render |
| D+36 | Feb 23 Tue | 09:00 ET | Instagram | `en-instagram-21` | I let go ages ago: As a Reel; organic only. | `ad-letgo-20-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+37 | Feb 24 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-21` | Life cards weekly prompt: a first bicycle ride. (condition: card maker live; otherwise no address, only the opening date) | `cards-01-zh-3x4` | B | AI |
| D+37 | Feb 24 Wed | 12:00 ET | Instagram | `en-instagram-16` | The dog came too: Life cards weekly prompt: the dog came too. (condition: card maker live; otherwise no address, only the opening date) | `cards-01-en-4x5` | C | AI |
| D+38 | Feb 25 Thu | 19:00 Beijing | Douyin | `zh-douyin-11` | Scene film "Already Let Go", in the week of the card "First bicycle ride" (card generated, marked). Organic only. | `ad-songshou-19-zh-9x16` | B | AI, AI product, render |
| D+38 | Feb 25 Thu | 16:00 ET | YouTube Shorts | `en-shorts-03` | Who is it?: "Permission", vertical. | `ad-permission-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+41 | Feb 28 Sun | 09:00 ET | TikTok | `en-tiktok-03` | Did you save it?: Again, only the cover changed. | `ad-saveit-19-en-9x16` | C | AI, AI people, AI product, FCC, render |
| D+42 | Mar 1 Mon | 20:00 Beijing | WeChat Channels | `zh-shipinhao-02` | "Take your time" posted again, unchanged. | `slow-25-zh-9x16` | B | AI, render |
| D+44 | Mar 3 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-22` | Life cards weekly prompt: the day an exam went wrong. (condition: card maker live; otherwise no address, only the opening date) | `cards-07-zh-3x4` | B | AI |
| D+44 | Mar 3 Wed | 09:00 ET | X | `en-x-17` (gaps to fill) | Cards made by others, shown with their consent and credit. (condition: at least six makers agreed) | `cards-all-en-1x1` | C | AI |
| D+44 | Mar 3 Wed | 12:00 ET | Instagram | `en-instagram-17` | Grandad's allotment: Life cards weekly prompt: grandad's allotment. (condition: card maker live; otherwise no address, only the opening date) | `cards-09-en-4x5` | C | AI |
| D+47 | Mar 6 Sat | 20:00 Beijing | WeChat Channels | `zh-shipinhao-09` | "Already Let Go" on Channels. Organic only. | `ad-songshou-19-zh-9x16` | B | AI, AI product, render |
| D+48 | Mar 7 Sun | 10:00 ET | YouTube | `en-youtube-12` | Nan’s Pie · A recipe that was never written down · ANet Card: "Nan's Pie", the 19-second landscape cut with the evening scene. Organic only. | `thumb-nanspie-en-16x9` `ad-nanpie-19-en-16x9` | C | AI, AI people, AI product, FCC, render |
| D+49 | Mar 8 Mon | 19:00 Beijing | Douyin | `zh-douyin-04` | Again, only the title changed. | `night-22-zh-9x16` | B | AI, render |
| D+51 | Mar 10 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-23` | Life cards weekly prompt: the last milk tooth. (condition: card maker live; otherwise no address, only the opening date) | `cards-04-zh-3x4` | B | AI |
| D+51 | Mar 10 Wed | 09:00 ET | X | `en-x-21` | Nan's pie: "Nan's Pie", landscape. Organic only. | `ad-nanpie-19-en-16x9` | C | AI, AI people, AI product, FCC, render |
| D+51 | Mar 10 Wed | 12:00 ET | Instagram | `en-instagram-18` | The parents' race: Life cards weekly prompt: the parents' race. (condition: card maker live; otherwise no address, only the opening date) | `cards-07-en-4x5` | C | AI |
| D+56 | Mar 15 Mon | 09:00 ET | Hackaday | owner writes | Log 4: Project log 4. | — | A | FCC |
| D+57 | Mar 16 Tue | 18:00 Beijing | Bilibili | `zh-bilibili-08` (gaps to fill) | Monthly dev log: what was done, what went wrong. | — | A / B | — |
| D+58 | Mar 17 Wed | 20:00 Beijing | Xiaohongshu | `zh-xiaohongshu-24` | Life cards weekly prompt: the letter you waited for. (condition: card maker live; otherwise no address, only the opening date) | `cards-09-zh-3x4` | B | AI |
| D+58 | Mar 17 Wed | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-07` (gaps to fill) | Monthly status. | `wx-inside-zh-235x100` `wx-inside-zh-1x1` | A writes / B posts | render |
| D+58 | Mar 17 Wed | 09:00 ET | Email | `en-email-04` (gaps to fill) | Where we are, February: Monthly letter. (condition: waiting list open) | — | A writes / C sends | FCC |
| D+58 | Mar 17 Wed | 09:00 ET | X | `en-x-18` (gaps to fill) | February status: Monthly status thread. | — | A / C | FCC |
| D+58 | Mar 17 Wed | 12:00 ET | Instagram | `en-instagram-19` | Chips on the sea wall: Life cards weekly prompt: chips on the sea wall. (condition: card maker live; otherwise no address, only the opening date) | `cards-10-en-4x5` | C | AI |
| D+62 | Mar 21 Sun | 10:00 ET | YouTube | `en-youtube-08` (gaps to fill) | Dev log 04: February: Monthly dev log, English subtitles. | — | A / C | FCC |
| D+63 | Mar 22 Mon | 19:00 Beijing | Kuaishou | `zh-kuaishou-02` | Spring repost. | `first-22-zh-9x16` | B | AI, render |
| D+84 | Apr 12 Mon | 09:00 ET | Hackaday | owner writes | Log 5: Project log 5. | — | A | FCC |
| D+85 | Apr 13 Tue | 18:00 Beijing | Bilibili | `zh-bilibili-09` (gaps to fill) | Monthly dev log. | — | A / B | — |
| D+86 | Apr 14 Wed | 21:00 Beijing | WeChat official account | `zh-gongzhonghao-08` (gaps to fill) | Monthly status. | `wx-inside-zh-235x100` `wx-inside-zh-1x1` | A writes / B posts | render |
| D+86 | Apr 14 Wed | 09:00 ET | Email | `en-email-05` (gaps to fill) | Where we are, March: Monthly letter. (condition: waiting list open) | — | A writes / C sends | FCC |
| D+86 | Apr 14 Wed | 09:00 ET | X | `en-x-19` (gaps to fill) | March status: Monthly status thread. | — | A / C | FCC |
| D+90 | Apr 18 Sun | 10:00 ET | YouTube | `en-youtube-09` (gaps to fill) | Dev log 05: March: Monthly dev log. | — | A / C | FCC |
<!-- calendar:end -->

## Appendix B: sequences after the waiting list, the sample and certification (generated from `gated.json`)

Anchors: E = the day the waiting list opens; S = the day the first sample passes its check; K = the day the campaign goes live;
C = the day certification is complete.

<!-- gated:start -->
| Anchor | Day | Channel | Lang | Content | Who | Condition | Notices |
|---|---|---|---|---|---|---|---|
| E | E+0 | X | en | The waiting list is open: The one post with the link in the text. | C | privacy notice final, form endpoint live, double opt-in tested, FCC notice beside the form | FCC |
| E | E+0 | Email | en | Welcome after confirmation: Sent automatically after confirmation; must match the site's mail text. | C | as above | FCC |
| E | E+0 | GitHub | en | README links the list: README links the waiting list. | A | as above | FCC |
| E | E+0 | Instagram | en | Link in bio: Bio link points to the landing page; bio text from the one-liners. | C | as above | FCC |
| S | S+0 | Internal | zh | Check against the fact sheet: size, keys, screen pages, lights, recording, approval; shoot 40 real photos and 3 clips. | A | first R29 + E4 unit works with firmware | — |
| S | S+2 | Bilibili | zh | Real footage; "hands-on" allowed; no "unboxing" before a packaging sample. | A / B | S passed | — |
| S | S+2 | YouTube | en | Dev log: the first fourth-generation unit: English subtitles. | A / C | S passed | FCC |
| S | S+3 | Xiaohongshu | zh | First time "real photos" may be written. | B | S passed | — |
| S | S+3 | X | en | Real photos of the first unit: Thread of real photos. | A / C | S passed | FCC |
| S | S+3 | Hackaday | en | Log: first unit: Project log: first unit. | A | S passed | FCC |
| S | S+5 | WeChat official account | zh | Each difference from the design, stated. | A | S passed | — |
| S | S+7 | Creators | zh | Lend 6-10 units with the fact sheet; the paid scripts zh-creator-01 to 03 must first be rewritten for creators who have used the unit, filed through the platforms and labelled as advertising. | B | at least 6 working units | — |
| S | S+7 | Creators | en | Prototype loans begin: Loans abroad with the fact sheet, never a script. | C | at least 6 working units | FCC |
| S | S+10 | Kickstarter | en | Submit the project for review: Submit for review: real photos and video, AI disclosure, no photorealistic renderings; story draft in the library. | A / C | S passed; campaign page, reward and refund terms approved by A and counsel | FCC |
| S | S+21 | Kickstarter | en | Pre-launch page: After approval, the pre-launch page; mentioned once in the monthly letter and on X. | C | Kickstarter approval | FCC |
| K | K+0 | Email | en | It can be backed now: The promised mail: FCC conditional-sale disclosure and refund terms. | A / C | go/no-go passed (section 11.4) | FCC |
| K | K+0 | X | en | The campaign is live: Real prototype film. | A / C | go/no-go passed | FCC |
| K | K+0 | YouTube | en | Campaign film: Campaign film (real footage). | C | go/no-go passed | FCC |
| K | K+0 | Reddit | en | One community, first person: One community only. | A | go/no-go passed | FCC |
| K | K+0 | Product Hunt | en | Product Hunt (optional): Only if the software side is usable; otherwise skip. | A / C | PH featuring guidelines met | FCC |
| K | K+1 | Instagram | en | The campaign is live: Real-footage Reel. | C | go/no-go passed | FCC |
| K | K+7 | Kickstarter | en | Update 1: First weekly update: numbers as they are. | A | campaign live | FCC |
| C | C+0 | WeChat official account | zh | Only now: price in China, sales channel, delivery time (with a basis). | A | SRRC and other required certificates in hand | — |
| C | C+0 | X | en | Authorized: Drop the FCC notice where authorised; CE only after the Declaration of Conformity. | C | FCC grant / EU DoC | FCC |
<!-- gated:end -->

## Appendix C: sources

Inside the repository: `brief/facts.md` (fact sheet), `site/BRIEF.md`, `page/maker/README.md`. External figures and rules cited in
the text, all read on 24 December 2026:

| What | Source | Date |
|---|---|---|
| Spring Festival holiday 2027 | <https://www.gov.cn/zhengce/content/202611/content_7085101.htm> | 2026-11-05 |
| Posting times | <https://buffer.com/resources/best-time-to-post-social-media>; Instagram: <https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram> | 2026-03-25 |
| Engagement medians | <https://buffer.com/resources/state-of-social-media-engagement-2026/> | 2026 |
| TikTok views per video, brand accounts | <https://www.socialinsider.io/social-media-benchmarks/tiktok> | 2025 data |
| Xiaohongshu interaction floor (estimate grade) | <https://www.digitaling.com/articles/1325232.html> | 2025 |
| Landing-page median | <https://unbounce.com/landing-page-benchmarks/> | year unclear |
| Lead and reservation conversion | <https://updates.kickstarter.com/the-beginners-prelaunch-playbook-for-tabletop-role-playing-game-ads/> | platform guidance |
| Cost per follower (vendor) | <https://www.pledgebox.com/post/what-you-need-to-know-to-go-from-follower-to-backer> | vendor data |
| Meta CTR and CPC | <https://www.wordstream.com/blog/facebook-ads-benchmarks-2025> | 2025 |
| TikTok CTR and CPM | <https://influee.co/ie/blog/tiktok-ads-benchmarks> | 2025 |
| Xiaohongshu boost, Juguang and creator rates (agency) | <https://www.sohu.com/a/1010723844_122729040> | 2026-04 |
| Rabbit R1 daily users | <https://9to5google.com/2024/09/26/rabbit-5000-people-use-the-r1-daily/> | 2024-09-26 |
| Humane AI Pin launch film | <https://futurism.com/the-byte/ai-pin-mistakes-launch-video> | 2023 |
| Kickstarter hardware rules | <https://help.kickstarter.com/en-us/articles/16236428> | 2026-08-06 |
| Kickstarter pre-launch pages | <https://help.kickstarter.com/en-us/articles/16236379> | 2026-08-06 |
| FCC 47 CFR 2.803 | <https://www.ecfr.gov/current/title-47/section-2.803> | as of 2026-12-22 |
| FTC 16 CFR 255 and 465 | <https://www.ecfr.gov> | current |
| EU AI Act Art. 50 | <https://digital-strategy.ec.europa.eu/en/faqs/code-practice-transparency-ai-generated-content> | applicable 2026-08-02 |
| PRC Advertising Law | <https://www.gov.cn/guoqing/2021-10/29/content_5647620.htm> | 2021 amendment |
| Internet Advertising Measures | <https://zh.wikisource.org/wiki/互联网广告管理办法> | in force 2023-05-01 |
| Anti-Unfair Competition Law | <https://www.news.cn/legal/20250627/4b6ec78bc9be4ea9a2968a9d34abd724/c.html> | in force 2025-10-15 |
| CAC labelling measures | <https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm> | in force 2025-09-01 |
| Hacker News | <https://news.ycombinator.com/newsguidelines.html>; <https://news.ycombinator.com/showhn.html> | read 2026-12-24 |
| Hackaday.io | <https://hackaday.io/page/8891> | read 2026-12-24 |
| Product Hunt featuring | <https://help.producthunt.com/en/articles/9883485-product-hunt-featuring-guidelines> | read 2026-12-24 |
| Instagram AI labels | <https://techcrunch.com/2026/12/02/instagram-cracks-down-on-undisclosed-realistic-ai-generated-content/> | 2026-12-02 |
| YouTube AI disclosure | <https://support.google.com/youtube/answer/14328491> | read 2026-12-24 |
| TikTok AI and commercial disclosure | <https://www.tiktok.com/community-guidelines/en/integrity-authenticity>; <https://ads.tiktok.com/resources/help/article/how-to-turn-on-the-commercial-content-disclosure-setting-in-tiktok> | read 2026-12-24 |
| Xiaohongshu formats (secondary) | <https://www.tixiaolu.com/v2/posts/v2-3f3331b3.html>; <https://resouci.com/xiaohongshu-video-note-spec-2026/> | 2026 |
| Bilibili bitrates (secondary) | <https://www.bilibili.com/opus/891367754490183699> | 2024 |
| Douyin upload limits | <https://developer.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/video-management/douyin/create-video/upload-video> | read 2026-12-24 |
| WeChat titles, digests and covers | <https://developers.weixin.qq.com/doc/service/api/draftbox/draftmanage/api_draft_add.html> | 2026-07-14 |
| Xiaohongshu on accounts run by AI tools | <https://m.gmw.cn/2026-03/10/content_1304371172.htm> | 2026-03-10 |
| Playdate, delayed shipping and first-year sales | <https://www.techspot.com/news/98361-playdate-handheld-sales-top-53000-units-fruitful-first.html> | 2023 |
| Xiaohongshu crowdfunding | <https://finance.sina.cn/2026-12-22/detail-inkeypiy2687188.d.html> | 2026-12-22 |
| Destinations (HTTP status, page text) | Checked with curl and by opening the files | 2026-12-24 |
