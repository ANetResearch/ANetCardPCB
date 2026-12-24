---
id: en-youtube-05
channel: youtube
kind: video
audience: developers who run coding agents
title: "Dev log 01: approving an AI agent on a card"
assets: []
tags: [ANetCard, ESP32, codingagents, devlog, hardware]
cta: "Read the board files"
link: https://github.com/ANetResearch/ANetCard
paid: false
note: "Same footage as the Chinese record with English subtitles; the speech stays Chinese. Studio: AI use No, as long as there is no synthetic voice and no generated picture. Fill the chapter times after the edit; no bracket may stay. The part Shot list is not published."
---
## Description
Our first development record: no rendering, no synthetic voice, one board on a desk. It is the previous generation, V3, an ESP32-C6 with firmware 0.6.2.

A coding agent stops halfway and needs a permission. The board wakes, the lights blink, the motor gives one short buzz. On the screen: who is asking, how much time is left, the risk level, a summary. The cursor rests on Deny. One press of the cross key moves it to Allow, A confirms, the screen says that the answer was sent, and the computer carries on.

Three more cases:
Pressing A straight away: the answer is Deny.
A high-risk request: the card can only deny it. Approval has to happen on the computer or the phone.
Nobody answers: when the time runs out, it counts as Deny.

The fourth-generation board is designed and not yet built, so it is not in this film. Its design files are public under CC BY-SA 4.0: https://github.com/ANetResearch/ANetCardPCB

Not done yet: battery life has not been measured, there is no radio or safety authorization, and turning speech into text needs a speech service you set up yourself.

This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.

## Chapters
0:00 The agent stops
[m:ss] The board wakes
[m:ss] What the screen says
[m:ss] Choose, then press
[m:ss] What if you just press A
[m:ss] A high-risk request
[m:ss] Nobody answers
[m:ss] Not done yet

## Pinned comment
Four rules: the cursor starts on Deny. Allowing takes a choice and a press. The card approves medium risk at most. No answer counts as Deny.
If one of them seems wrong to you, say so here. The next record follows a request from the computer to the card.

## End screen
Next: a request, from computer to card.

## Shot list
The footage comes from zh-bilibili-05, where the shot list is written out. For the English version: subtitles at most two lines of 42 characters; translate what is on the board’s screen the first time it is readable; keep “Deny” and “Allow” in capitals only where the screen does. Keep out of the picture: real project names, code, accounts, tokens, network names, house numbers, other people’s faces. The agent is called “coding agent” on screen, without a brand name, until the lawyer has answered.
