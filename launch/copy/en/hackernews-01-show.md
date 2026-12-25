---
id: en-hackernews-01
channel: hackernews
kind: thread
audience: Hacker News
title: "Show HN: ANet Card, a pocket terminal for coding agents’ permission prompts"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "human_only. Hacker News accepts no generated or AI-edited text. This file holds points; the owner writes the post and the first comment himself and answers every comment in person. For hardware the site asks for a video or a detailed article, so post only when clip-approve and photo-hand exist. Link the board repository, never the waiting list or a shop. Do not ask anyone to upvote or comment. Post once; if it sinks, let it."
source: "Rules on the card: ANetCard, firmware/main/ask.h and docs/card-protocol.rst. Rating, expiry, first answer, masking: ANet-Inbox, docs/topics/requests.rst, claude-code.rst, routing.rst, internal/risk/risk.go. Board: docs/topics/r27.rst, r30.rst. Speech and storage: brief/facts.md. Site rules: news.ycombinator.com/showhn.html, read 25 December 2026."
---
Title as above: no capitals for emphasis, no exclamation mark.

Points for the post, in this order:
- What it is. A terminal about the size of an audio cassette, with a cross key and A and B keys. When a coding agent wants permission, has a question or a plan to approve, the prompt goes to the card and you answer there.
- Who rates the risk. ANet Inbox, on your own computer, before anything is sent. It checks a list of patterns: deleting, sending data out, paying, reading credentials and changing security settings are high. What the agent says about itself can raise the rating, never lower it.
- What the card may do. Deny anything, approve up to medium. The reason is one comment in firmware/main/ask.h: it cannot tell who holds it.
- How you answer. Deny is selected first. The cross key chooses, A confirms, B leaves it for later. An approval given on the card counts once.
- What silence means. Never yes. A headless run gets a denial; an interactive session goes back to its prompt in the terminal.
- It also records. Tap A, then hold it: a WAV file on a microSD card, no network. A phone browser fetches the files over the card’s own WPA2 hotspot.
- The board. ESP32-S3R8, four layers, 85.60 × 53.98 mm. The files are in the linked repository, and so is the router that laid the tracks (tools/eda, C++).
- What you want to hear. Is medium the right ceiling for a thing that anyone can pick up? What must a summary of 120 bytes never leave out?

Limits, all together in the first comment:
- The card shows a summary of at most 120 bytes and two or three options. It is no place to read a diff.
- A list of patterns can miss something. So can the masking of secrets that runs before a request leaves the computer.
- Requests and messages pass through our hub and need a network. They are sealed end to end with X25519, HKDF-SHA256 and ChaCha20-Poly1305 (ANetCard, docs/card-protocol.rst).
- Speech is not recognized on the card. Questions go to ANet Local on a Mac on the same network, or to MiniMax with an API key of your own; recordings become text only through MiniMax. We host no speech service.
- Once the API key is set, recordings are uploaded in the background, and there is no switch to prevent it. Recordings and the API key are stored in the clear.
- The public firmware source, in ANetCard, is version 0.6.2, written for an ESP32-C6. Say which version runs on the card you show.
- The tools in the board repository were written with a coding agent; the commits name it.
- Licenses: board files CC BY-SA 4.0, board tools Apache-2.0, ANet Inbox a modified Apache-2.0 with added conditions. The firmware source can be read under the terms stated in ANetCard; do not call it open source.

Where to point when somebody asks: firmware/main/ask.h in ANetCard for the rules on the card; docs/topics/requests.rst and internal/risk/risk.go in ANet-Inbox for rating, expiry and the first valid answer among several devices; docs/topics/r27.rst in ANetCardPCB for the routing. The documentation of card and board is in Chinese, that of ANet Inbox in English.

Only in an answer, and only if asked: the price will be announced when orders open, and the waiting list hears it first; FCC authorization, RoHS and CCC are in hand; the page is card.agentnetwork.org.cn/en/.

Do not claim: “secure” as a promise, speech without a network, a figure for battery life, weight or accuracy, a date, a price, a comparison with other products.

Name no agent but Claude Code. Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.
