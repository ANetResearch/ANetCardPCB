---
id: en-x-03
channel: x
kind: thread
audience: makers, PCB designers, firmware developers
title: ""
assets: [prod-board-en-16x9]
tags: []
cta: "Read the board files"
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "Eight posts. Post 1 carries the board poster. Post 4 carries two pictures, the top and the bottom copper: yaka-r30-1-top.png and yaka-r30-4-bottom.png, in the folder launch/media/board of the repository. If the photograph of the bare board (photo-board) is ready, it goes with post 6. The numbers are those of revision R30."
source: "Copper pictures drawn from the design file by tools/eda/layers.py. Numbers from docs/topics/r27.rst, docs/topics/r28.rst and docs/topics/r30.rst (revision R30)."
---
## 1
The board inside ANet Card is the size of a bank card: 85.60 × 53.98 mm, four layers, 313 parts, 2,256 pieces of track, 805 vias. It had to be correct. We also wanted it to be good to look at. A thread on how it was drawn.

## 2
One width for each kind of net. Ordinary signals run at 0.127 mm from end to end. Ground and 3.3 V take 0.254 mm, battery and USB power 0.5 mm. The antenna feed is 0.32 mm for 49.9 ohms, the USB pair 0.25 mm with a 0.155 mm gap.

## 3
It wasn’t always this calm. Up to revision R26 the router widened every segment as far as the space allowed. Electrically fine, visually nervous: 59 different widths, 1,042 width changes inside single tracks. R27 fixed the widths first and routed afterward: 8 widths.

## 4
On the top layer, signals mostly run across; on the bottom, mostly up and down, joined by 45° bends. The router weighs length, bends, vias and direction, then lifts tracks out a few millimeters at a time and lays them again. It keeps a change only if the whole gets better.

## 5
Outside the pad copper there are no right angles and no acute joins. Track segments shorter than 0.3 mm went from 1,045 in R26 to 119 in R28. The antenna feed, the USB pair and the crystal keep their fixed routes, and everything else goes around them.

## 6
The keys have no switches. Under A lie four curved pieces of bare gold, side by side; under each arm of the cross key, a half-moon cut in two. A rubber dome with a dot of carbon comes down and joins them.

## 7
What it carries: an ESP32-S3 with 8 MB PSRAM and 16 MB flash, a 1.47-inch display, two MEMS microphones, a 35 × 20 mm speaker, a headphone jack, a microSD slot, a vibration motor, six RGB lights, and pads for a filament light that draws a cross through the back plate.

## 8
The design files are CC BY-SA 4.0. Our router is Apache-2.0, in the same repository:
https://github.com/ANetResearch/ANetCardPCB

Join the waiting list for ANet Card and be the first to know: https://card.agentnetwork.org.cn/en/

Product shown as a 3D rendering. Appearance and specifications may change.
