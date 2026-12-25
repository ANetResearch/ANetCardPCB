---
id: en-hackaday-01
channel: hackaday
kind: email
audience: Hackaday editors
title: "Two ESP32 cards that pair by sound, on a board laid by its own router"
assets: []
tags: [ESP32, PCB, openhardware, voice]
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "human_only. Hackaday.io deletes AI-generated content, and Hackaday takes no press releases. This file holds points; the owner documents the project on Hackaday.io first (photographs of a unit from production, two project logs at least, views of the design files only as labeled CAD renderings, no generated pictures, no synthetic voice), then writes a short tip himself to tips@hackaday.com. The title is the suggested subject line. After the day of photographs."
source: "Keys: brief/facts.md, 按键, and NOTICE of ANetCardPCB. Sound: ANetCard, docs/nearby.rst, firmware/main/ultra.cc. Router: tools/eda, docs/topics/r27.rst, drafts/R30/reports. Case: docs/topics/enclosure.rst. Hackaday’s wishes: hackaday.com/submit-a-tip, read 25 December 2026."
---
What to say, in your own words, in this order. The editors ask for the parts that interest their readers, so three of these are enough.

- What it is: an ESP32-S3 terminal about the size of an audio cassette. Coding agents send it their permission prompts, with Deny selected first. It also records WAV files to microSD without a network.
- Pairing by sound: two cards find each other by short-range radio. Then one plays a tune, and above the tune, between 17.6 and 20.8 kHz, seventeen tones carry a proof made from the key they have just agreed on. The other card picks them out with fixed-point Goertzel filters. The write-up is docs/nearby.rst, the code firmware/main/ultra.cc, both in ANetCard.
- The keys: the contacts on the board follow the original Game Boy Advance rubber pads, with the geometry of the open OpenTendo-AGB project. The case is designed around the original cross key and rubber pads and the A and B caps of the Game Boy Advance SP.
- The board: four layers, 85.60 × 53.98 mm, laid by a router that is in the repository (tools/eda, Apache-2.0). An earlier revision came out with 59 different track widths; with one width per net class there are eight.
- The case: the wheel sticks out by 3.35 mm, so the board goes into the one-piece body tilted by about eight degrees. In the back plate a filament lies in a groove and shines through a cross that the print leaves free.
- Links: the project page on Hackaday.io first, then the two repositories.

Limits, in one sentence each: speech to text needs a network and a speech service; the public firmware source is version 0.6.2, written for an ESP32-C6, so say which version runs on the card in the photographs; the firmware can be read under the terms stated in its repository, and it is not open source; the tools were written with a coding agent, and the commits name it; a board or case made from the files is not a certified unit.

Attach: photo-front, photo-back, photo-board, photo-ask and clip-two-cards; at most one view of the design files, labeled as a CAD rendering.

Do not send: generated pictures, the campaign films, a press release, a figure for battery life or weight, a date, a price. If they ask what it costs: the price will be announced when orders open, and the waiting list hears it first.

Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by Nintendo.
