---
id: en-reddit-01
channel: reddit
kind: thread
audience: r/esp32
title: "I built a small ESP32 terminal that shows my coding agents’ permission requests, with Deny selected by default"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "For r/esp32, posted by the owner from a personal account with history. Read the sidebar first and ask the moderators if showcase posts need permission. Rewrite it in your own voice before posting: Reddit communities notice and remove generated text. Lead with real photos and a screen capture of the V3 prototype running 0.6.2; label every R29 picture “render of the design, not built”. No waiting-list link in this post."
---
I’ve been building ANet Card, a small terminal with a 1.47" screen, a cross key and A/B buttons. The idea: a coding agent should have somewhere to ask before it does something, other than a terminal window nobody is looking at. Disclosure up front: it’s my project, it isn’t for sale yet, and if there is a crowdfunding campaign later, it won’t be posted here.

**What works today** (previous-generation prototype, ESP32-C6, firmware 0.6.2)

- **Approval requests.** When an agent (for example Claude Code) asks for permission, asks a question or waits for plan approval, our ANet Inbox service pushes it to the card. Screen wakes, LEDs and vibration. The page shows the agent, time left, risk level, a summary and two or three options. Deny is preselected; the D-pad chooses, A confirms, B defers.
- The card can approve at most medium risk. High-risk requests can only be denied on the card. Unanswered requests expire as denied. If several devices get the same request, the first valid answer wins. Quiet hours: no sound, screen stays off.
- **Recording.** Tap A, then hold A, to start or stop. WAV files go to the microSD card. No network needed.
- **Getting files off.** The card can start its own hotspot (WPA2, new password every time, QR code to join) and serves a page where a phone browser can play, download and delete recordings. Nothing goes through the internet.
- **Card to card.** Contacts are added in person: both screens show the same four digits and both people confirm, up to 32 contacts. Text, quick phrases and voice messages are sealed end to end and relayed through our hub, with signed delivery receipts. Each card generates its own identity on first boot and keeps the private key.
- Signed OTA updates (ECDSA P-256) with automatic rollback, and flashing from desktop Chrome or Edge.

**Designed, not built** (board revision R30)

ESP32-S3R8 (8 MB PSRAM, 16 MB flash), 1.47" 320×172 display, two MEMS mics, 35×20 mm speaker, 3.5 mm jack, microSD, six RGB LEDs, a COB filament light behind the back plate, vibration motor, 6-axis IMU, 62×30 mm LiPo, USB-C. Four layers, 85.6 × 54 mm.

**What it doesn’t do, so nobody has to find out later**

No speech recognition on the device. Hold-to-talk (ASR, conversation, TTS) currently goes either to a Mac on the same LAN running our ANet Local app, or to a MiniMax developer key you configure yourself (a mainland China service). Transcribing recordings needs the key; the Mac doesn’t do that yet. Speech is Chinese-first; English isn’t verified yet. Once a key is configured, recordings on the card are uploaded in the background for transcription, and there is no record-only switch yet. Files and key sit on the card in the clear.

**Where I’d like input**

1. Two MEMS mics and a speaker amp on a four-layer board. In the headphone corner a power track splits the audio-ground region, and one 0.254 mm track rejoins it; AGND meets GND at a single link (R56). Has anyone measured noise floors on similar S3 audio designs?
2. Anything you wish you’d known when moving a project from the C6 to the S3?
3. The in-person pairing is a four-digit comparison on both screens. Would you trust that, or want something else?

Board files (CC BY-SA 4.0): https://github.com/ANetResearch/ANetCardPCB
Firmware and app (source public, license for new code not settled yet): https://github.com/ANetResearch/ANetCard

Pictures of the board are 3D renderings of the design; the product is in development. Claude Code is a trademark of Anthropic, and I’m not affiliated with them.

Required notice for the US, since the device has a radio: This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.
