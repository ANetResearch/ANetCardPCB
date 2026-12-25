---
id: en-reddit-01
channel: reddit
kind: thread
audience: r/esp32
title: "I built a small ESP32-S3 terminal that shows my coding agents’ permission requests, with Deny selected by default"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "Points for the owner, who writes the post himself from a personal account with history: Reddit communities notice generated text and remove it. Read the sidebar of r/esp32 first and ask the moderators whether a finished product may be shown. After the day of photographs: lead with photo-hand, photo-ask and photo-board, and label every view of the design files as a rendering. No link to the waiting list or a shop in this post."
source: "Requests: brief/facts.md, 审批. Hardware: docs/topics/r30.rst, docs/topics/audit-schematic.rst (S4, F6, F7, 录音与关机流程), docs/reference/pinout.rst. Firmware version: README of ANetCard."
---
Say first who you are: this is your product, it will be sold, and the post links no shop and no list.

Points for the post, in this order:
- What it does. When a coding agent, for example Claude Code, asks for permission, the request appears on the card with the agent, the time left, the risk and two or three options. Deny is selected first, the cross key chooses, A confirms. Tap A, then hold it, and the card records a WAV file to microSD without a network.
- What is in it. ESP32-S3R8 with 8 MB PSRAM, 16 MB flash, a 1.47-inch display with 320 × 172 pixels, two MEMS microphones, a 35 × 20 mm speaker, a 3.5 mm jack, six RGB LEDs, a six-axis motion sensor, a 62 × 30 mm battery, USB-C. Four layers, 85.60 × 53.98 mm.

Three details this community may care about, each written up in ANetCardPCB:
- Recording with the power switch at OFF. Holding A or B powers the board, and the first thing the firmware does is pull GPIO2 high to keep the supply on. When the file is closed it lets GPIO2 go, and the board is off again. Let go of the key before that first step, and there is no recording. (docs/topics/audit-schematic.rst)
- Waking from deep sleep. On the S3 only GPIO0 to GPIO21 can do that. A, B, the press of the wheel and the motion sensor sit there. The cross key hangs on an I/O expander without an interrupt line and cannot wake the board. (docs/topics/r30.rst)
- GPIO19 and GPIO20 belong to the on-chip USB after every start, a wake-up from deep sleep included. The wheel and the motion sensor use them, so the firmware has to claim them each time. (docs/topics/r30.rst)

Limits, all in one place:
- Speech is not recognized on the chip. Questions go to our app on a Mac on the same network, or to MiniMax with an API key of your own; recordings become text only through MiniMax, and once the API key is set they are uploaded in the background.
- Recordings and the API key are stored in the clear.
- The public firmware source, in ANetCard, is version 0.6.2, written for an ESP32-C6. Say which version runs on the card in the photographs. Its terms are stated in that repository; do not call it open source.

Questions to end with:
- The cross key cannot wake the board, because its expander has no interrupt line. Would you have spent one of the 22 pins on it?
- Two cards add each other in person by comparing four digits on both displays. Would you trust that?

Do not claim: a figure for battery life, weight or accuracy, a date, a price, a comparison. If somebody asks what it costs: the price will be announced when orders open, and the waiting list hears it first.

Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.
