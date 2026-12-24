---
id: en-reddit-02
channel: reddit
kind: thread
audience: r/PrintedCircuitBoard
title: "[Review Request] 4-layer ESP32-S3 board, 85.6 × 54 mm: audio, LiPo power path, 2.4 GHz antenna feed"
assets: []
tags: []
cta: ""
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "For r/PrintedCircuitBoard, posted by the owner. Follow the community’s review-request format from the sidebar: schematic as PDF (export it from the editor: File, Export, PDF), every copper layer as its own image (yaka-r29-1-top.png to yaka-r29-6-silk-bottom.png, in the folder launch/media/board of the repository), no screenshots of the editor only. Rewrite in your own voice."
source: "Numbers from docs/topics/r27.rst, r28.rst, r29.rst and manufacture.rst."
---
Looking for a review before the first order. Nothing has been fabricated yet.

**What it is:** the main board of a small terminal (ANet Card): ESP32-S3R8, 1.47" LCD, two MEMS mics, an amplifier and a 35×20 mm speaker, 3.5 mm jack, microSD, 62×30 mm LiPo with USB-C charging, vibration motor, RGB LEDs. 85.60 × 53.98 mm, 45° chamfer top left. Parts on both sides.

**Stack-up:** top signal, GND plane, power plane, bottom signal. JLC 4-layer, ENIG, standard SMT, panelized with rails.

**Width rules (one width per class):**
- Signals 0.127 mm everywhere
- GND and 3.3 V 0.254 mm (0.203 at fine-pitch pins)
- BAT+, VIN, VOUT, VBUS 0.50 mm on outer layers
- Power on the inner power layer 1.0 mm, down to 0.5 mm where it didn’t fit
- RF feed 0.32 mm, 49.9 Ω, no cut-outs in the reference plane below
- USB pair 0.25 / 0.155 mm, 87.8 Ω
- Spacing rule 0.102 mm; vias 0.50 / 0.30 mm

Routed with a router I wrote (in the repo): 2,227 track segments, 803 vias, no unconnected nets, no clearance violations in an independent check.

**Where I’m least sure:**

1. **Audio ground.** In the headphone corner a power track splits the audio ground region. Next to R56 (the AGND–GND link) there was no room, so the audio side reaches its via through a 0.254 mm track 1.7 mm long. Would you re-route the power track, or accept it and measure the noise floor?
2. **Inner-layer power.** The inner power layer’s copper is about half the outer thickness. IPC-2221 estimate for 1.0 mm there: about 0.65 A at 10 °C rise, 0.9 A at 20 °C. Some short 0.5 mm runs remain. The supply calculations assume 1 A on the battery and USB paths. Comfortable, or widen before ordering?
3. **Margins.** Spacing is 0.102 mm against JLC’s 0.09 mm, pad-to-track 0.103 against 0.10. Would you open these up?
4. Anything in the power path (battery and USB switch-over) that looks wrong to you.

Attached: schematic PDF, each copper layer, silkscreen, and a 3D render (labelled as such).

Files, CC BY-SA 4.0: https://github.com/ANetResearch/ANetCardPCB

Required notice for the US, since the device has a radio: This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.
