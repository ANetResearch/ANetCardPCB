<!-- GitHub renders a single README per repository. Keep README.md and README.zh-CN.md in step. -->
<p align="right">
  <strong>English</strong> | <a href="./README.zh-CN.md" hreflang="zh-CN">简体中文</a>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r30-overview.jpg" alt="ANet Card PCB, revision R30, 3D rendering and front view" width="100%"></a>
</p>

<p align="center">
  <strong>Main board of ANet Card: a landscape layout with the screen in the centre, the D-pad on the left and A/B on the right.</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="Revision R30" src="https://img.shields.io/badge/revision-R30-E93024?style=flat-square"></a>
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img alt="Project site" src="https://img.shields.io/badge/site-GitHub%20Pages-0D0D0F?style=flat-square"></a>
  <a href="docs/index.rst"><img alt="Documentation" src="https://img.shields.io/badge/docs-Sphinx-0D0D0F?style=flat-square"></a>
  <img alt="JLCEDA Pro 4.1" src="https://img.shields.io/badge/JLCEDA%20Pro-4.1-3A3F47?style=flat-square">
  <img alt="ESP32-S3R8" src="https://img.shields.io/badge/MCU-ESP32--S3R8-3A3F47?style=flat-square">
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/">Layout viewer</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads">Downloads</a> ·
  <a href="#layout">Layout</a> ·
  <a href="#workflow">Workflow</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/card/en/">The card</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/launch/en/">Launch campaign</a>
</p>

# ANet Card PCB

**ANet Card PCB** holds the main board of [ANet Card](https://github.com/ANetResearch/ANetCard) (YaKa v4.0) and the tool chain that produces its layout. The board follows a landscape arrangement: the screen sits in the centre of the front, the D-pad on the left, A/B on the right, and SELECT/START below the screen on its vertical axis. The project is kept in JLCEDA Pro (`.epro2`). Each revision is regenerated headlessly from the delivered project, checked with the editor's own DRC, and published on the [project site](https://anetresearch.github.io/ANetCardPCB/) with a WebGL 3D model of the board (parts rebuilt from their package parameters, official AGB rubber pads and key caps), an interactive layout viewer and downloadable project files.

> **Status and notices.** Product pictures are 3D renderings. The fourth-generation board and case are designed and have not been built; appearance and specifications are subject to change. Game Boy Advance and GBA SP are trademarks of Nintendo, named here only to describe the origin of the key parts; this project is not affiliated with Nintendo. This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.

## Latest news

- **2026-12-25** · Revision **R30**: the interrupt outputs of the NFC front end and of the motion sensor go to the MCU: PN532 IRQ to GPIO3, QMI8658A INT2 to GPIO20. Events arrive by interrupt instead of I2C polling, and both parts can wake the MCU from deep sleep. No part is added: C99 is turned round and moves by 0.83 mm, R116 is turned round in place, C10 moves by 0.10 mm, and every other part keeps its place. Firmware has to release GPIO19 and GPIO20 from the on-chip USB first. A passive tag cannot wake a PN532 that is powered down, so tags in standby need its automatic polling. There are no open connections, and the editor DRC lists the same 13 items. The result has not yet been proven in hardware.
- **2026-12-25** · **Page for readers overseas**: [English](https://anetresearch.github.io/ANetCardPCB/card/en/), [French](https://anetresearch.github.io/ANetCardPCB/card/fr/) and [Spanish](https://anetresearch.github.io/ANetCardPCB/card/es/), with a live 3D model of the card, a film of 48 seconds, the state of development, and a waiting list. The page sets no cookies and loads nothing from other servers. Its sources and the service for the list are in `launch/site/`.
- **2026-12-24** · **Launch campaign**: the [campaign page](https://anetresearch.github.io/ANetCardPCB/launch/) presents 21 films in 210 exports, 453 posters, 186 texts in Chinese and English, an instruction booklet, a maker for life cards, and the complete plan with its calendar. The masters are in the [release](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12); the studio that renders them is in `launch/studio/`. The lettering on the rear of case E4 and on the styles Panel and Cockpit now reads PERSONAL AGENT TERMINAL; the geometry is unchanged.
- **2026-12-23** · Revision **R29**: the net names of the two roller phases are corrected (phase A is on GPIO48, phase B on GPIO47; the wiring does not change, and firmware written to the R28 names has to swap the two). Pin names in the schematic are consistent: ten pins of U1 show their GPIO number, active-low resets end in _N, and the interface sheet is up to date. The COB record is a filament instead of a pin header, and its series resistor R106 is 3.3 Ω instead of 2.2 Ω. New files: SMT parts list, list of parts mounted by hand, and an interface table. Placement and copper are those of R28, there are no open connections, and the editor DRC lists 13 items. The result has not yet been proven in hardware.
- **2026-12-23** · Enclosure **E4** for board R28, replacing E3: the Game Boy Advance SP A/B buttons are checked against a CAD model and teardown photographs (8.0 mm caps, 12.9 mm overall including keys), and posts in the body keep them from turning or being swapped. The cap height still has to be confirmed on a real part. The site has a new [specification sheet](https://anetresearch.github.io/ANetCardPCB/#spec). No sample has been made.
- **2026-12-23** · Enclosure **E3** for board R28, replacing E2: front and side walls are one piece without seams, and the rear is a single flat plate with a cross of light. Eleven appearances, six of which only change the UV print on a shared body, and three key sets; the default uses Game Boy Advance SP buttons on the GBA rubber pads, with button dimensions estimated from photographs. The [enclosure viewer](https://anetresearch.github.io/ANetCardPCB/enclosure.html) now has a measuring tool. No sample has been made yet.
- **2026-12-22** · Revision **R28**: the areas around the MCU and the power switch-over are routed again: segments under 0.3 mm fall from 76 and 59 to 30 and 32, layer changes from 101 and 66 to 91 and 55. Supply feeds on L16 are 1.0 mm wide, and 0.5 mm where space is short. Fabrication and assembly are checked against the published JLCPCB capabilities, and the smallest silkscreen text is now 1.0 mm. Schematic and placement are unchanged, there are no open connections, and the editor DRC lists 13 items. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R27**: the whole board is routed again with one track width per net class: 8 widths instead of 59, 2381 track segments instead of 3799, 242 segments under 0.3 mm instead of 1045, and one via size (0.50 / 0.30 mm). R120 holds the LCD in reset until the firmware releases it, and the motor record now names the MT0720. 313 parts in unchanged positions, 4 layers, no open connections, editor DRC 14 items instead of 50. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R26**: the power switch-over is corrected: the battery switch now turns on after USB is removed (gate of Q5 on VBUS, bleeder R117, C130 reduced to 1 µF). The push contact of the roller goes to GPIO19. Capacitors move next to the flash and NFC supply pins, the regulators and the NFC controller get more ground vias, and the speaker amplifier gets a second ground link. 312 parts, 4 layers, no open connections, editor DRC 50 items. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R25**: the I2C pull-ups R11 and R12 change from 4.7 kΩ to 2.2 kΩ, in the schematic and on the board. The estimated rise time falls from 187 to 331 ns to 88 to 155 ns, within the 300 ns allowed at 400 kHz. Placement and routing are those of R24; 4 layers, no open connections, editor DRC 50 items. The result has not yet been proven in hardware. The [audit](https://anetresearch.github.io/ANetCardPCB/audit.html) found one fault in the power switch-over circuit; R26 corrects it.
- **2026-12-22** · Revision **R24**: the COB lamp gets two rear solder lands (1.8 × 1.55 mm) for its wires instead of a 2.54 mm pin-header footprint, without holes, marked COB with its polarity. The series resistor R106 changes from 47 Ω to 2.2 Ω: about 127 mA for a 3 V lamp, within the limit of 250 mA. The label MOTOR that R23 printed at these lands by mistake is corrected. The bias line of MIC2 leaves the antenna matching network. Placement and all other tracks are unchanged; 4 layers, no open connections, editor DRC 50 items. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R23**: the board cut-out of the headphone jack J2 (6.30 × 14.5 mm) is drawn and the silkscreen is tidied. The speaker has 0.96 mm at both ends and at least 1.0 mm to every other part. The LCD clock and data differ by 0.24 mm and the TF clock and data by 7.94 mm instead of 49.3 mm, within the timing at 60 MHz. The RF feed is 0.32 mm wide (49.9 Ω) and the antenna window grows to 6.3 × 4.0 mm. The board is routed again on 4 layers with no open connections; the editor DRC reports 50 items. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R22**: the board is fully routed. 4 layers, no open connections; about 4.69 m of track, 869 vias and 407 teardrops, with 45° corners. The main USB pair is matched to 0.013 mm; the RF feed is a 50 Ω microstrip with one layer change; the ground plane is unbroken and the analogue ground joins it at one point. 25 parts are adjusted for routing; the screen, keys, sockets and battery stay. The editor DRC falls from 745 items to 77, with no clearance violation among tracks, vias, teardrops and pours. The result has not yet been proven in hardware.
- **2026-12-22** · Revision **R21**: at least 5 mm of free space for the mated plug in front of each rear socket (speaker 5.19 mm, battery 5.33 mm, NFC 5.75 mm). The speaker socket moves up by 0.60 mm, the roller down by 1.60 mm, and the battery socket up and to the left; 11 parts move in total, the rest is R20.
- **2026-12-22** · Revision **R20**, laid out to be routed. Fine-pitch ICs keep a fan-out channel of about 0.95 mm to their support parts, which stand in straight, symmetric rows and are assigned to slots by wire length and crossings. A new trial router completes 97.4% of the connections on 4 layers (R19: 90.7%; the proven V3 board: 99.7%); 6 layers give a similar result, so the board stays at 4. The ESP32-S3 is turned by 90° so that its flash pins face the flash. The NFC socket faces the same way and now sits 5.75 mm from the battery.
- **2026-12-22** · Revision **R19**, front first. The ESP32-S3 moves to the front, right of the screen, with its crystal 0.65 mm and its flash 2.35 mm from the package and the chip-side matching network between the roller locating holes; a 50 Ω line of about 26 mm joins it to the antenna-side network, which stays at the feed on the rear. Parts go to the front wherever they need not sit next to a rear connector: 247 on the front and 61 on the rear (R18: 214 and 94), with 33 parts brought forward and none sent back. The battery (now X 10.0 to 72.0 mm) and the speaker keep a 1.0 mm empty safety zone, and within 3.0 mm of the battery the rear carries only 0402-class parts, so that a battery at the edge of its tolerance does not lift the back cover. The tab-mount 3.5 mm jack keeps the front clear over its body and 1.0 mm around it. The PN532 moves between the D-pad and SELECT/START. The off-line checker now treats the through vias in the U1 exposed pad as holes. The screen, keys and LEDs keep their R18 positions.
- **2026-12-21** · Revision **R18**, a composed layout on both sides. Every IC sits at the centre of its own island, with its support parts in straight rows ordered by pin on a common 0.85 mm pitch; blocks share baselines and lattices, and all parts except USB-C, the charge LED, A/B and the motor are orthogonal. The five ICs above the screen share one baseline, with the codec on the screen axis; the power MOSFETs form two rows on a 4.6 mm lattice; the two NFC transmit ladders are mirror images; the TF ESD parts line up with the socket pins. The battery is placed at its actual size, 62 × 30 mm, 2.25 mm left of the R17 area, with its lead rising from its left end into the battery socket as on V3. The speaker is placed at 35 × 20 mm, and its 2 mm lead leaves the +X end 3 mm above the lower edge and runs under the TF socket to the speaker socket at the upper right. The whole antenna matching chain is now on the rear, within 5.3 mm of the feed. The screen, keys and LEDs keep their R17 positions.
- **2026-12-21** · Revision **R17**, re-laid out after the proven V3 board (ESP32-C6). The WS2812B chain LED7 to LED3 returns to a row under the screen (4.00 mm pitch, 4.41 mm below the module, centred on the screen axis); the single LED1 sits at the upper right of the front, and the charge LED2 returns to the rear next to USB-C. The main controller U1 moves to the rear right strip next to the antenna (9.1 mm; 48.7 mm in R16), with the nine matching parts between its LNA_IN pin and the feed, all within about 6 mm of the feed, and the crystal 5.8 mm from U1. The screen keeps its place. The D-pad moves 1.50 mm down. A/B stays: an exact clearance search shows it can rise at most 0.10 mm before its pad meets the lower-right corner of the screen. The roller moves 1.50 mm up the right edge. The 3D model on the site now loads in Firefox.
- **2026-12-21** · Revision **R16**: the screen returns to the height of the delivered project (module centre (47.75, 32.25) mm, 0.50 mm higher; R15 was 11.61 mm higher) and sits 4.95 mm right of the board centre. A/B follow the GBA convention with A at the upper right (SW4 at 10°, A-B line at 29.1°). The D-pad, A/B and SELECT/START clear the outlines of the official AGB rubber pads, found by a raster search of the front. The roller moves 11.25 mm up the right edge; the main controller and its support parts move as a group above the screen. The 3D model on the site now shows parts at their package size and the official AGB rubber pads and caps.
- **2026-12-21** · Revision **R15**: the PCB is synchronised with the V4 schematic (286 to 308 parts). The screen moves 2.00 mm to the right at unchanged height, SELECT/START align with the screen axis at X = 44.799 mm, and the rear mechanical parts follow the R13 assembly model. V3 copper, regions and plane splits are removed. The remaining 160 parts are placed automatically. Routing has not started.

## Specification

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#spec"><img src="site/static/spec-sheet.png" alt="ANet Card specification sheet (Chinese)" width="100%"></a>
</p>

The weight is an estimate; battery capacity and run time are still to be measured. The pictures are renderings.

## Enclosure

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/enclosure.html"><img src="assets/readme/e4-overview.jpg" alt="Enclosure E4: styles, rear plate and exploded view" width="100%"></a>
</p>

The enclosure follows the board: screw holes, screen, keys, LEDs, microphones and connectors are read from the project file, so a new board revision gets its case by running `tools/case/build.sh` again. The run also checks interference, clearances and assembly paths. Structure, wiring and assembly are described in the [enclosure notes](docs/topics/enclosure.rst).

## Downloads

| File | Contents |
|---|---|
| [`YaKa-v4.0-R30.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R30.epro2) | V4 schematic and the routed PCB, ready to open in JLCEDA Pro 4.1 or later. |
| [`bom-smt.csv`](drafts/R30/bom-smt.csv), [`assembly.csv`](drafts/R30/assembly.csv) | SMT parts list with LCSC numbers, and the parts mounted by hand. |
| [Interface table](docs/reference/pinout.rst) | Port, pin, net name and end points of the MCU and the I/O expanders. |
| [`plan-r30.json`](drafts/R30/plan-r30.json), [`routes.json`](drafts/R30/routes.json) | Coordinates of all parts with the reason for each, and the final routing data. |
| [`YaKa-v4.0-R29.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R29.epro2), [`YaKa-v4.0-R28.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R28.epro2), [`YaKa-v4.0-R27.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R27.epro2), [`YaKa-v4.0-R26.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R26.epro2), [`YaKa-v4.0-R25.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R25.epro2), [`YaKa-v4.0-R24.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R24.epro2), [`YaKa-v4.0-R23.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R23.epro2), [`YaKa-v4.0-R22.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R22.epro2), [`YaKa-v4.0-R21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R21.epro2), [`YaKa-v4.0-R20.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R20.epro2), [`YaKa-v4.0-R19.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R19.epro2), [`YaKa-v4.0-R18.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R18.epro2), [`YaKa-v4.0-R17.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R17.epro2), [`YaKa-v4.0-R16.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R16.epro2), [`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | Previous revisions, kept for comparison. |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | The delivered project: V4 schematic with the V3 PCB, not yet synchronised. |

The enclosure files ([STEP](enclosure/E4/YaKa-Case-E4-STEP.zip), [STL](enclosure/E4/YaKa-Case-E4-STL.zip), [artwork](enclosure/E4/YaKa-Case-E4-Artwork.zip)) are kept in `enclosure/E4/`.

SHA-256 checksums are listed on the [downloads section](https://anetresearch.github.io/ANetCardPCB/#downloads) of the site.

## Layout

| Item | R30 |
|---|---|
| Board | 85.598 × 53.975 mm, 4 layers, 45° chamfer at the upper-left corner |
| Screen | Module centre (47.75, 32.25) mm, unchanged since R16: 0.50 mm above the delivered project, 4.95 mm right of the board centre |
| Keys | Unchanged since R17: D-pad SW1 at (15.35, 17.5) mm; A/B SW4 at (71.25, 13.5) mm, 10°, A at the upper right; SELECT/START on the screen axis X = 47.75 mm |
| LEDs | WS2812B chain LED7 to LED3 in a row at Y = 18.145 mm, each with its decoupling capacitor directly below; LED1 at the upper right (78.5, 44.0) mm; charge LED2 on the rear next to USB-C |
| Composition | Front first; a fan-out channel of about 0.95 mm around each fine-pitch IC, then straight rows on a 0.95 to 1.05 mm pitch; U12, U10 and U11 on one baseline Y = 47.90 mm, the codec on the screen axis; all parts orthogonal except USB-C, LED2, A/B and the motor |
| Routing | 4 layers, no open connections; 2256 track segments, 805 vias, 974 teardrops; signals 0.127 mm, supply branches 0.254 mm, supply feeds 0.50 mm (1.0 mm on L16); L15 is an unbroken ground plane, L16 carries 3.3 V with an analogue ground area and the supply feeds |
| Differential pairs | USB from the ESD part to the CH340K: 25.68 and 26.1 mm, no vias, 87.8 Ω; connector side below 1 ps apart (USB full speed, 83 ns bit time) |
| Buses | Largest clock-to-data difference: LCD SPI 6.33 mm, TF SPI 2.60 mm (60 MHz); I2S 19.91 mm, I2C 23.93 mm; all within the timing of the parts |
| Battery | 62 × 30 mm at X 10.0 to 72.0, Y 0.5 to 30.5 mm (rear); 1.0 mm empty safety zone; only 0402-class parts on the rear within 3.0 mm; lead from the left end up into the battery socket, 5.34 mm from the cell |
| Speaker | 35 × 20 mm at X 24.31 to 59.31, Y 33.5 to 53.5 mm (rear), the size framed on the V3 silkscreen; 0.96 mm to the jack and to the TF socket at its ends, at least 1.0 mm to every other part; 2 mm lead from the +X end, 3 mm above the lower edge, under the TF socket to the speaker socket at the upper right |
| Main controller and RF | U1 on the front at (71.72, 32.85) mm, 90°, flash pins facing the flash above; crystal on the lower-left corner, on the other side of the RF line; feed 0.32 mm wide, 49.9 Ω, 26.4 mm with one layer change to the matching network; antenna window 6.3 × 4.0 mm on all layers |
| Jack | Sink-mount 3.5 mm jack J2 on the rear in a board cut-out of 6.30 × 14.5 mm at the upper edge; the front is clear over it and 1.0 mm around it |
| Right edge | Roller centre (81.75, 28.40) mm; NFC socket under the roller at (81.35, 16.60) mm; speaker socket at the upper right |
| Plug clearance | Speaker 5.19 mm, battery 5.33 mm, NFC 5.75 mm in front of the socket face |
| Parts | 313: 252 on the front, 61 on the rear; positions unchanged since R27 except C99, R116 and C10 in R30; I2C pull-ups R11 and R12 2.2 kΩ |
| COB lamp | Two rear lands of 1.8 × 1.55 mm on a 2.54 mm pitch for soldered wires, at (2.27, 19.57) mm, polarity marked; series resistor R106 3.3 Ω, about 91 to 152 mA, final value after measuring the first board |
| Key set | Official AGB rubber pads (outlines from the footprint keep-outs), D-pad cap, A/B caps and one-piece SELECT/START |
| DRC | 13 items, no open connections: 5 clearances (3 between the J2 lands and the cut-out, 2 inside the SW2 footprint); 7 pair rules; 1 for the bounding box of SCREW3 |
| Fabrication | Narrowest track 0.127 mm against the 0.09 mm limit of JLCPCB for multilayer boards; parts on both sides, so standard assembly with a panel and 5 mm rails, see [fabrication and assembly](docs/topics/manufacture.rst) |

Coordinates are in millimetres from the lower-left corner of the board, X to the right and Y up.

## Workflow

1. Download the current revision from the site.
2. Edit it in JLCEDA Pro and export an `.epro2`.
3. Commit the file to `incoming/`, or attach it to an issue, with a note on the intent.
4. The tool chain compares it semantically with the current revision, folds the changes into the placement plan, regenerates the revision from the delivered project, runs DRC and updates the site.

Regenerating a revision requires the JLCEDA Pro client on Linux with a virtual display:

```sh
python3 drafts/R21/make_plan.py --out drafts/R21
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R21/plan-r21.json drafts/R21/cleanup-r21.json out YaKa-v4.0-R21
# routing: base project from the step above (kept in WORK), see the NOTES.md in drafts/R28, drafts/R29 and drafts/R30
python3 drafts/R25/pullup.py base /tmp/anet-build/project
python3 drafts/R26/schematic.py /tmp/anet-build/project
bash drafts/R26/sync.sh /tmp/anet-build/project
python3 drafts/R27/schematic.py /tmp/anet-build/project
bash drafts/R26/sync.sh /tmp/anet-build/project
gunzip -c drafts/R28/routes-raw.json.gz > /tmp/raw.json
python3 drafts/R28/polish.py /tmp/raw.json drafts/R28/routes.json
python3 drafts/R28/export.py plan
python3 drafts/R28/export.py args /tmp/route-args.json /tmp/anet-build/project
tools/eda/route_build.sh /tmp/anet-build/project drafts/R28/plan-r28.json /tmp/route-args.json /tmp/anet-r28 YaKa-v4.0-R28
python3 drafts/R29/schematic.py $PROJECT && bash drafts/R26/sync.sh $PROJECT     # PROJECT: the folder project printed by the step above
bash drafts/R29/finish.sh $PROJECT /tmp/anet-r29 YaKa-v4.0-R29 && python3 drafts/R29/records.py /tmp/anet-r29
python3 drafts/R30/schematic.py $PROJECT && bash drafts/R26/sync.sh $PROJECT
python3 drafts/R30/board.py drafts/R30/routes.json && python3 drafts/R30/export.py plan && python3 drafts/R30/export.py args /tmp/route-args.json $PROJECT
tools/eda/route_build.sh $PROJECT drafts/R30/plan-r30.json /tmp/route-args.json /tmp/anet-r30 YaKa-v4.0-R30
python3 tools/site/build_site.py --out build/site
```

## Repository layout

| Path | Contents |
|---|---|
| `original/` | The delivered project and its SHA-256. Never modified. |
| `design/` | The current revision as an `.eprj3` folder project, for file-by-file review. |
| `drafts/R30/` | Current revision: scripts for the two interrupt lines (schematic and local routing), final routing data, part lists, check records, exported project and notes. |
| `drafts/R29/` | Basis of R30: script for the net names, pin names and part records, part lists, check records, exported project and notes. |
| `drafts/R28/` | Basis of R29: finishing and export scripts, final routing data, fabrication check, exported project and notes. |
| `drafts/R27/` | Basis of R28: net classes, routing and finishing scripts, final routing data, exported project, reports and notes. |
| `drafts/R26/` | Basis of R27: scripts for the schematic changes, local placement and routing, exported project, reports and notes. |
| `drafts/R25/` | Basis of R26: script for the pull-up resistors, exported project, reports and notes. |
| `drafts/R24/` | Basis of R25: script for the COB lands and the changed tracks, final routing data, exported project, reports and notes. |
| `drafts/R23/` | Basis of R24: mechanical data, placement, routing, silkscreen and check scripts, final routing data, exported project, reports and notes. |
| `drafts/R22/`, `drafts/R21/`, `drafts/R20/`, `drafts/R19/`, `drafts/R18/`, `drafts/R17/`, `drafts/R16/`, `drafts/R15/` | Previous revisions, kept for comparison; R23 starts from the synchronised R21 project and the R22 plan. |
| `drafts/R14/` | Superseded tool-chain draft, kept for the record. |
| `enclosure/E4/` | Enclosure for R28, R29 and R30: STEP, STL and artwork packages, web data and check reports. |
| `tools/case/` | Enclosure generator, fit check, web export; part, sequence and harness data. |
| `tools/eda/` | Offline readers, geometry, legalisation and rendering (Python); headless editor scripts (JavaScript); `build.sh`. |
| `tools/site/`, `site/` | Site generator, 3D model data generator, STL converter, templates and static assets (three.js r170 vendored under `site/static/vendor/three`; the AGB A/B cap mesh under `site/static/models`). |
| `launch/` | Launch campaign of ANet Card: films, posters, copy in Chinese and English, plan and calendar, campaign page, and the studio that renders them. |
| `docs/` | Sphinx documentation. |

## Documentation

The documentation is written with Sphinx and the Read the Docs theme. Start at [docs/index.rst](docs/index.rst):

- [Overview](docs/intro/overview.rst), [downloading and opening the project](docs/intro/download.rst), [workflow](docs/intro/workflow.rst)
- [Layout goals and mechanical constraints](docs/topics/layout.rst), [schematic audit](docs/topics/audit-schematic.rst), [PCB audit](docs/topics/audit-pcb.rst), [fabrication and assembly](docs/topics/manufacture.rst), [enclosure](docs/topics/enclosure.rst), [R30 design notes](docs/topics/r30.rst), [R29 design notes](docs/topics/r29.rst), [R28 design notes](docs/topics/r28.rst), [R27 design notes](docs/topics/r27.rst), [R26 design notes](docs/topics/r26.rst), [R25 design notes](docs/topics/r25.rst), [R24 design notes](docs/topics/r24.rst), [R23 design notes](docs/topics/r23.rst), [R22 design notes](docs/topics/r22.rst), [R21 design notes](docs/topics/r21.rst), [R20 design notes](docs/topics/r20.rst), [R19 design notes](docs/topics/r19.rst), [R18 design notes](docs/topics/r18.rst), [R17 design notes](docs/topics/r17.rst), [R16 design notes](docs/topics/r16.rst), [R15 design notes](docs/topics/r15.rst)
- [Project file format](docs/topics/file-format.rst), [placement legalisation](docs/topics/placement.rst), [headless editor](docs/topics/headless.rst), [project site](docs/topics/site.rst)
- [Tool reference](docs/reference/tools.rst), [design rules](docs/reference/rules.rst), [revision history](docs/news.rst)

Build locally with `pip install -r docs/requirements.txt` and `make -C docs html`.

## Licence

Hardware design files are licensed under [CC BY-SA 4.0](LICENSE). The D-pad, A/B and START/SELECT contact geometry derives from [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB) (CC BY-SA 4.0). Code under `tools/` and the site generator are licensed under [Apache-2.0](tools/LICENSE); the vendored three.js is MIT-licensed. See [NOTICE](NOTICE) for attributions.
