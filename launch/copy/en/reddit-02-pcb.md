---
id: en-reddit-02
channel: reddit
kind: thread
audience: r/PCB or r/electronics, where the sidebar allows a finished board with its files
title: "Our own router left 59 track widths on a 4-layer ESP32-S3 board. Now there are eight. Files and numbers inside"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "Points for the owner, who writes the post himself. Not for r/PrintedCircuitBoard: its rules allow a review only before a board is ordered, and no show and tell. Take r/PCB or r/electronics, read the sidebar and ask the moderators first. After the day of photographs: photo-board first, then every copper layer as an image of its own (yaka-r30-1-top.png to yaka-r30-6-silk-bottom.png, in the folder launch/media/board of the repository) and the schematic as a PDF exported from the editor. No screenshots of the editor."
source: "Numbers: drafts/R28/reports/route-quality.json (R26), drafts/R30/reports/route-quality.json, zone-quality.json (R26 in drafts/R28), clearance.json, rf-check.json; docs/topics/r27.rst, r28.rst (线宽核算, 局限), manufacture.rst. Rules of r/PrintedCircuitBoard as quoted in search results on 25 December 2026; the sidebar itself could not be opened from here."
---
Say first who you are: the board belongs to ANet Card, a product of yours that will be sold. Its files are public under CC BY-SA 4.0. No link to a shop.

Points for the post, in this order:
- The mistake. The router, a negotiated-congestion maze router in C++ (tools/eda), found the paths. A script then widened every piece of track as far as its neighbors allowed, each piece on its own. Revision R26 came out with 59 widths.
- The cure. First decide how wide each kind of net has to be, then route. After that take out one track at a time, lay it again, and keep the new one only if the board as a whole gets better.
- The result, R26 against R30. Track widths: 59, now 8. Changes of width within a track: 1,042, now 36. Segments: 3,799, now 2,256. Segments shorter than 0.3 mm: 1,045, now 119.
- What it cost. Around the processor the tracks add up to 150 mm more than their shortest ways; in R26 it was 110 mm.
- The widths. Signals 0.127 mm. Ground and 3.3 V 0.254 mm, 0.203 mm at fine pins. Battery and supply 0.50 mm on the outer layers, 1.0 mm on the power layer. Antenna feed 0.32 mm, 49.9 Ω. USB pair 0.25 mm with 0.155 mm between, 87.8 Ω. The eighth is a single piece of 0.2 mm at the antenna pin of the processor. Vias 0.50 / 0.30 mm.
- The stack. Four layers, 1.6 mm, immersion gold. Under the top layer an unbroken ground plane, then 3.3 V with an area of analog ground, then the bottom layer.

Where it is tight, all in one place:
- In the headphone corner a supply track divides the analog ground. One track of 0.254 mm joins the two parts.
- On the power layer 36 mm of supply track are only 0.5 mm wide; the longest piece is 6.9 mm.
- Spacing goes down to 0.102 mm. The board house allows 0.09 mm.
- Impedance and heating are calculated, with a field solver in the repository and IPC-2221. Say “calculated”.
- The router and the scripts were written with a coding agent; the commits name it.

Questions to end with:
- Which of these places would you change first in the next revision?
- How do you keep analog ground in one piece when the headphone jack sits in a corner?

Do not claim: a figure for battery life or weight, a date, a price. If somebody asks what it costs: the price will be announced when orders open, and the waiting list hears it first.
