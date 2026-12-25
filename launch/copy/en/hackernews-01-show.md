---
id: en-hackernews-01
channel: hackernews
kind: thread
audience: Hacker News
title: "Show HN: ANet Card, a pocket terminal for answering coding agents’ requests"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "human_only. Hacker News accepts no generated or AI-edited text. This file is a brief: the owner writes the post and the first comment in their own words and answers every comment personally. Link the board repository or a technical write-up with a video of the V3 prototype, never the waiting list. Do not ask anyone to upvote or comment. Post once; if it sinks, let it."
---
Title, as suggested above: no capitals for emphasis, no exclamation mark, under 80 characters.

Points for the text, in this order:
- What it is in one line: a cassette-sized terminal with a cross key and A and B keys; agents ask, you answer on the card.
- What runs today on the previous-generation prototype (ESP32-C6, firmware 0.6.2): ANet Inbox pushes a coding agent’s permission prompt, question or plan approval to the card; the page shows agent, time left, risk, summary, two or three options; Deny is preselected; the cross key chooses, A confirms, B defers.
- The rules and why: the card approves at most medium risk; high-risk requests can only be denied there; expiry counts as deny; first valid answer wins across devices; quiet hours stay dark.
- It also records: tap then hold A, WAV to microSD, no network; files come off over the card’s own WPA2 hotspot to a phone browser.
- Designed, not built: board R30 with ESP32-S3R8, four layers, 85.60 × 53.98 mm; files public under CC BY-SA 4.0, the router under Apache-2.0.
- What you want from HN: criticism of the approval rules and of the board.
- End the post with the FCC notice, word for word: “This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.”

Points for the first comment:
- How a request travels: agent, ANet Inbox, card, answer back; what happens when two devices answer.
- The limits, stated before anyone asks: no on-device speech recognition; hold-to-talk goes to ANet Local on a Mac in the same network or to a MiniMax developer key you configure; transcribing recordings needs the key, and once it is set, recordings upload in the background and there is no record-only switch yet; files and key sit on the card in the clear; English speech is not verified.
- What is open and what is not: board files CC BY-SA 4.0, tools Apache-2.0, case STEP and STL; firmware source is public but the license for new code is not settled, so do not call it open source.
- Why physical keys: a decision should take a deliberate press, and a key tells you when the card listens.
- The one example agent you name: Claude Code. Claude Code is a trademark of Anthropic; ANet Card is not affiliated with Anthropic.

Do not claim: that speech works without a network or on the card alone, “secure” as a promise, any battery or weight figure, any date or price, any comparison with other products.

Pictures of the board are 3D renderings of the design files; the product is in development.
