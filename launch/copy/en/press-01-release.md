---
id: en-press-01
channel: press
kind: press
audience: technology, design and family-life editors
title: "ANet Card: a pocket terminal with keys"
assets: [prod-size-en-16x9, prod-board-en-16x9, prod-spec-en-16x9, key-song-en-16x9, life-night-en-16x9, save-60-en-16x9]
tags: []
cta: ""
link: https://anetresearch.github.io/ANetCardPCB/card/en/
paid: false
note: "Fill in the brackets (company, city, date, contact) before sending. Send with the press kit (press-kit-en.zip in the release, nineteen pictures without a headline and their captions) and the pictures listed in assets, each with its notice in the caption. Never send this to Hackaday. If a status changes, change this text before sending it."
source: "Every fact stands in brief/facts.md."
---
ANet Card: a pocket terminal with keys, for your voice and your AI agents

In development. Board design files published under CC BY-SA 4.0.

[City], [date]. [Company name] today introduced ANet Card, a pocket terminal the size of an audio cassette, with a cross key and round A and B keys. It is made for two moments that deserve a deliberate press: keeping a voice, and answering an AI agent that asks before it acts. ANet Card is in development. Its firmware runs today on the team’s previous-generation prototype boards; the fourth-generation board and case are designed and have not yet been built.

Answering agents
When a coding agent, for example Claude Code, asks for permission, poses a question or waits for approval of a plan, ANet Inbox sends the request to the card. The screen wakes, and lights and a vibration motor give notice. The page shows the agent’s name, the time left, the risk level, a summary and two or three options, with Deny selected first. The cross key chooses, A confirms, B leaves the request for later. The card approves up to medium risk. High-risk requests can only be denied on the card and must be allowed on a phone or computer. A request that expires counts as denied, and requests that arrive during quiet hours make no sound and leave the screen dark.

Keeping a voice
A short press of A followed by a hold starts or ends a recording. Recordings are saved as WAV files to a microSD card and need no network. The card can open its own Wi-Fi hotspot, with a new WPA2 password each time, so that a phone browser can play, download and delete recordings without the internet. Holding A records a voice message of up to sixty seconds for a contact; contacts are added in person by comparing a four-digit code, and messages between cards are sealed end to end and relayed by the ANet hub.

What the speech features need today
Hold-to-talk speech recognition, conversation and speech synthesis currently require either ANet Local running on a Mac in the same network, or a MiniMax developer key configured by the user. Transcripts and summaries of recordings are available only through a configured key. There is no hosted service for general users. Once a key is configured, recordings on the microSD card are uploaded in the background for transcription; there is not yet a setting to keep recordings without uploading, and recordings and the key are stored on the card in the clear. The speech features are built for Chinese first. English, French and Spanish speech is in development.

The keys
The case is designed around original button parts: the cross key and conductive rubber of the Game Boy Advance, and the A and B caps of the Game Boy Advance SP, all bought in. The supply of the key parts is confirmed at the prototype stage.

Status
Works today (firmware 0.6.2, previous-generation prototype boards): approval requests from coding agents; recording to microSD; retrieval over the card’s own hotspot; contacts added in person; sealed messages between cards; alarms, to-dos and reminders; signed network updates with automatic rollback; flashing from desktop Chrome or Edge.
Designed (board R30, case E4; not yet built): ESP32-S3R8 with 8 MB PSRAM and 16 MB flash; 1.47-inch 320 × 172 color display; two MEMS microphones; 35 × 20 mm speaker; 3.5 mm headphone jack; 2.4 GHz Wi-Fi; six RGB lights, a filament cross light in the back plate, a vibration motor and a six-axis motion sensor; 62 × 30 × 3.5 mm lithium battery with USB-C charging; 89.2 × 57.6 × 11.0 mm; eleven case styles.
Not yet measured: battery life, capacity, standby time, charging time and weight.
Not yet available: finished units, photographs of the finished card, radio certification, a date.

Open files
The board design files are published under CC BY-SA 4.0 and the board tools under Apache-2.0 at github.com/ANetResearch/ANetCardPCB. The case is published as STEP and STL files with UV print artwork. The firmware and app source is public at github.com/ANetResearch/ANetCard; the license for new code has not been decided.

The films
The campaign opens with Save, a one-minute film about a song a girl left half-sung in 1988 and her daughter finished thirty-eight years later. The people, rooms and voices in the films were generated with AI; the people do not exist. In the main films the card is rendered from its design data and set into each shot. In a few short scenes made for advertising, the card in the actors’ hands was drawn by the video model, and only the closing picture is a rendering.

Availability
No date is announced. A planned price is stated on the project page, marked as a plan and not an offer; the waiting list opens there once its privacy notice is final: https://anetresearch.github.io/ANetCardPCB/card/en/

About [Company name]
[Company name] builds ANet, a network for personal agents. ANet Card is the part you hold.

Media contact
[Name], [email address]

Notes
3D renderings. Product in development; appearance and specifications are subject to change.
Contains AI-generated content.
Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by Nintendo.
Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.
This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.
