---
id: en-x-03
channel: x
kind: thread
audience: makers, PCB designers, firmware developers
title: ""
assets: [prod-board-en-16x9]
tags: []
cta: Read the board files
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "Nine posts. Post 1 carries the board poster (product series, Main board R29, front: a 3D rendering of the design data; the parts stand as in R30). Post 4 carries two pictures, the top and the bottom copper: yaka-r30-1-top.png and yaka-r30-4-bottom.png, in the folder launch/media/board of the repository. Nothing in this thread is generated. Post 9 is the FCC notice and stays the last reply."
source: "Copper pictures drawn from the design file by tools/eda/layers.py. Numbers from docs/topics/r27.rst, docs/topics/r28.rst and docs/topics/r30.rst (revision R30)."
---
## 1
The board inside ANet Card measures 85.60 × 53.98 mm, the size of a bank card. Four layers, 2,256 track segments, 805 vias. We wanted it to be correct, and also good to look at. A thread on how it was drawn.

## 2
One width for each kind of net. Every signal runs at 0.127 mm from end to end. Ground and 3.3 V take 0.254 mm, battery and USB power 0.5 mm. The antenna feed is 0.32 mm for 49.9 ohms, the USB pair 0.25 mm with a 0.155 mm gap.

## 3
It wasn’t always this calm. Up to revision R26 the router widened every segment as far as the space allowed. Electrically fine, visually nervous: 59 different widths, 1,042 width changes inside single tracks. R27 fixed the widths first and routed afterwards: 8 widths.

## 4
On the top layer, signals mostly run across; on the bottom, mostly up and down, joined by 45° bends. The router prices length, bends, vias and direction, then lifts tracks out a few millimeters at a time and lays them again, keeping a change only if the total cost drops.

## 5
Outside the pad copper there are no right angles and no acute joins. Track segments shorter than 0.3 mm went from 1,045 in R26 to 119 in R28. The antenna feed, the USB pair and the crystal keep their original fixed routes.

## 6
What it carries: an ESP32-S3 with 8 MB PSRAM and 16 MB flash, a 1.47-inch display, two MEMS microphones, a 35 × 20 mm speaker, a headphone jack, a microSD slot, a vibration motor, six RGB lights, and pads for a filament light that draws a cross through the back plate.

## 7
None of this has been made yet. The numbers come from calculations and rule checks: no unconnected nets, no clearance violations. The first board will tell us the rest, starting with the audio noise floor, where a power track crosses the audio ground.

## 8
Design files: CC BY-SA 4.0. The router we wrote for it: Apache-2.0, in the same repository. Any revision can be rebuilt from the original project and checked.

https://github.com/ANetResearch/ANetCardPCB

The pictures are a 3D rendering and plots of the design files. Product in development.

## 9
This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.
