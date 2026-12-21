<!-- GitHub renders a single README per repository. Keep README.md and README.zh-CN.md in step. -->
<p align="right">
  <strong>English</strong> | <a href="./README.zh-CN.md" hreflang="zh-CN">简体中文</a>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r18-overview.png" alt="ANet Card PCB, revision R18, 3D model and front view" width="100%"></a>
</p>

<p align="center">
  <strong>Main board of ANet Card: a handheld layout with the screen in the centre, the D-pad on the left and A/B on the right.</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="Revision R18" src="https://img.shields.io/badge/revision-R18-E93024?style=flat-square"></a>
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
  <a href="#documentation">Documentation</a>
</p>

# ANet Card PCB

**ANet Card PCB** holds the main board of [ANet Card](https://github.com/ANetResearch/ANetCard) (YaKa v4.0) and the tool chain that produces its layout. The board follows a handheld arrangement: the screen sits in the centre of the front, the D-pad on the left, A/B on the right, and SELECT/START below the screen on its vertical axis. The project is kept in JLCEDA Pro (`.epro2`). Each revision is regenerated headlessly from the delivered project, checked with the editor's own DRC, and published on the [project site](https://anetresearch.github.io/ANetCardPCB/) with a WebGL 3D model of the board (parts rebuilt from their package parameters, official AGB rubber pads and key caps), an interactive layout viewer and downloadable project files.

## Latest news

- **2026-12-21** · Revision **R18**, a composed layout on both sides. Every IC sits at the centre of its own island, with its support parts in straight rows ordered by pin on a common 0.85 mm pitch; blocks share baselines and lattices, and all parts except USB-C, the charge LED, A/B and the motor are orthogonal. The five ICs above the screen share one baseline, with the codec on the screen axis; the power MOSFETs form two rows on a 4.6 mm lattice; the two NFC transmit ladders are mirror images; the TF ESD parts line up with the socket pins. The battery is placed at its actual size, 62 × 30 mm, 2.25 mm left of the R17 area, with its lead rising from its left end into the battery socket as on V3. The speaker is placed at 35 × 20 mm, and its 2 mm lead leaves the +X end 3 mm above the lower edge and runs under the TF socket to the speaker socket at the upper right. The whole antenna matching chain is now on the rear, within 5.3 mm of the feed. The screen, keys and LEDs keep their R17 positions.
- **2026-12-21** · Revision **R17**, re-laid out after the proven V3 board (ESP32-C6). The WS2812B chain LED7 to LED3 returns to a row under the screen (4.00 mm pitch, 4.41 mm below the module, centred on the screen axis); the single LED1 sits at the upper right of the front, and the charge LED2 returns to the rear next to USB-C. The main controller U1 moves to the rear right strip next to the antenna (9.1 mm; 48.7 mm in R16), with the nine matching parts between its LNA_IN pin and the feed, all within about 6 mm of the feed, and the crystal 5.8 mm from U1. The screen keeps its place. The D-pad moves 1.50 mm down. A/B stays: an exact clearance search shows it can rise at most 0.10 mm before its pad meets the lower-right corner of the screen. The roller moves 1.50 mm up the right edge. The 3D model on the site now loads in Firefox.
- **2026-12-21** · Revision **R16**: the screen returns to the height of the delivered project (module centre (47.75, 32.25) mm, 0.50 mm higher; R15 was 11.61 mm higher) and sits 4.95 mm right of the board centre. A/B follow the GBA convention with A at the upper right (SW4 at 10°, A-B line at 29.1°). The D-pad, A/B and SELECT/START clear the outlines of the official AGB rubber pads, found by a raster search of the front. The roller moves 11.25 mm up the right edge; the main controller and its support parts move as a group above the screen. The 3D model on the site now shows parts at their package size and the official AGB rubber pads and caps.
- **2026-12-21** · Revision **R15**: the PCB is synchronised with the V4 schematic (286 to 308 parts). The screen moves 2.00 mm to the right at unchanged height, SELECT/START align with the screen axis at X = 44.799 mm, and the rear mechanical parts follow the R13 assembly model. V3 copper, regions and plane splits are removed. The remaining 160 parts are placed automatically. Routing has not started.

## Downloads

| File | Contents |
|---|---|
| [`YaKa-v4.0-R18.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R18.epro2) | V4 schematic and R18 placement, ready to open in JLCEDA Pro 4.1 or later. |
| [`plan-r18.json`](drafts/R18/plan-r18.json), [`moves-r18.csv`](drafts/R18/moves-r18.csv) | Coordinates of all parts with the reason for each, and the parts moved in R18. |
| [`YaKa-v4.0-R17.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R17.epro2), [`YaKa-v4.0-R16.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R16.epro2), [`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | Previous revisions, kept for comparison. |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | The delivered project: V4 schematic with the V3 PCB, not yet synchronised. |

SHA-256 checksums are listed on the [downloads section](https://anetresearch.github.io/ANetCardPCB/#downloads) of the site.

## Layout

| Item | R18 |
|---|---|
| Board | 85.598 × 53.975 mm, 4 layers, 45° chamfer at the upper-left corner |
| Screen | Module centre (47.75, 32.25) mm, unchanged since R16: 0.50 mm above the delivered project, 4.95 mm right of the board centre |
| Keys | Unchanged from R17: D-pad SW1 at (15.35, 17.5) mm; A/B SW4 at (71.25, 13.5) mm, 10°, A at the upper right; SELECT/START on the screen axis X = 47.75 mm |
| LEDs | WS2812B chain LED7 to LED3 in a row at Y = 18.145 mm, each with its decoupling capacitor directly below; LED1 at the upper right (78.5, 44.0) mm; charge LED2 on the rear next to USB-C |
| Composition | Each IC at the centre of an island of pin-ordered rows (0.85 mm pitch, inner ends aligned); U9, U12, U10, U11 and U6 on one baseline Y = 47.30 mm; power MOSFETs on a 4.6 mm lattice; NFC transmit ladders mirrored; all parts orthogonal except USB-C, LED2, A/B and the motor |
| Battery | 62 × 30 mm at X 9.0 to 71.0, Y 0.5 to 30.5 mm (rear); lead from the left end up into the battery socket, which sits 3.66 mm from that end as on V3 |
| Speaker | 35 × 20 mm at X 24.5 to 59.5, Y 33.5 to 53.5 mm (rear); 2 mm lead from the +X end, 3 mm above the lower edge, under the TF socket to the speaker socket at the upper right |
| RF | U1 on the rear at (74.99, 9.59) mm, 8.4 mm from the antenna; LNA_IN 5.7 mm from the feed; the nine matching parts all on the rear within 5.3 mm of the feed; crystal 7.8 mm and flash 11.9 mm from U1 |
| Right edge | Roller centre (81.75, 30.00) mm; NFC socket under the roller; speaker socket at the upper right |
| Parts | 308: 214 on the front, 94 on the rear; 287 moved from R17, each with its reason in the plan |
| Key set | Official AGB rubber pads (outlines from the footprint keep-outs), D-pad cap, A/B caps and one-piece SELECT/START |
| DRC | 755 items: 752 unrouted connections; 2 inside the SW2 footprint; 1 for the square bounding box of the round SCREW3 head (the same three layout items as R17) |

Coordinates are in millimetres from the lower-left corner of the board, X to the right and Y up.

## Workflow

1. Download the current revision from the site.
2. Edit it in JLCEDA Pro and export an `.epro2`.
3. Commit the file to `incoming/`, or attach it to an issue, with a note on the intent.
4. The tool chain compares it semantically with the current revision, folds the changes into the placement plan, regenerates the revision from the delivered project, runs DRC and updates the site.

Regenerating a revision requires the JLCEDA Pro client on Linux with a virtual display:

```sh
python3 drafts/R18/make_plan.py --out drafts/R18
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R18/plan-r18.json drafts/R18/cleanup-r18.json out YaKa-v4.0-R18
python3 tools/site/build_site.py --out build/site
```

## Repository layout

| Path | Contents |
|---|---|
| `original/` | The delivered project and its SHA-256. Never modified. |
| `design/` | The current revision as an `.eprj3` folder project, for file-by-file review. |
| `drafts/R18/` | Current revision: mechanical frame, placement helpers, generator, placement plan, clean-up list, mechanical areas, exported project, DRC report and notes. |
| `drafts/R17/`, `drafts/R16/`, `drafts/R15/` | Previous revisions, kept for comparison; R18 takes its board geometry from the R17 export and keeps its screen, keys and LED row. |
| `drafts/R14/` | Superseded tool-chain draft, kept for the record. |
| `tools/eda/` | Offline readers, geometry, legalisation and rendering (Python); headless editor scripts (JavaScript); `build.sh`. |
| `tools/site/`, `site/` | Site generator, 3D model data generator, STL converter, templates and static assets (three.js r170 vendored under `site/static/vendor/three`; the AGB A/B cap mesh under `site/static/models`). |
| `docs/` | Sphinx documentation. |

## Documentation

The documentation is written with Sphinx and the Read the Docs theme. Start at [docs/index.rst](docs/index.rst):

- [Overview](docs/intro/overview.rst), [downloading and opening the project](docs/intro/download.rst), [workflow](docs/intro/workflow.rst)
- [Layout goals and mechanical constraints](docs/topics/layout.rst), [R18 design notes](docs/topics/r18.rst), [R17 design notes](docs/topics/r17.rst), [R16 design notes](docs/topics/r16.rst), [R15 design notes](docs/topics/r15.rst)
- [Project file format](docs/topics/file-format.rst), [placement legalisation](docs/topics/placement.rst), [headless editor](docs/topics/headless.rst), [project site](docs/topics/site.rst)
- [Tool reference](docs/reference/tools.rst), [design rules](docs/reference/rules.rst), [revision history](docs/news.rst)

Build locally with `pip install -r docs/requirements.txt` and `make -C docs html`.

## Licence

Hardware design files are licensed under [CC BY-SA 4.0](LICENSE). The D-pad, A/B and START/SELECT contact geometry derives from [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB) (CC BY-SA 4.0). Code under `tools/` and the site generator are licensed under [Apache-2.0](tools/LICENSE); the vendored three.js is MIT-licensed. See [NOTICE](NOTICE) for attributions.
