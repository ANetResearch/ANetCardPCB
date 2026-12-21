<!-- GitHub renders a single README per repository. Keep README.md and README.zh-CN.md in step. -->
<p align="right">
  <strong>English</strong> | <a href="./README.zh-CN.md" hreflang="zh-CN">简体中文</a>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r16-overview.png" alt="ANet Card PCB, revision R16, 3D model and front view" width="100%"></a>
</p>

<p align="center">
  <strong>Main board of ANet Card: a handheld layout with the screen in the centre, the D-pad on the left and A/B on the right.</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="Revision R16" src="https://img.shields.io/badge/revision-R16-E93024?style=flat-square"></a>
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

- **2026-12-21** · Revision **R16**: the screen returns to the height of the delivered project (module centre (47.75, 32.25) mm, 0.50 mm higher; R15 was 11.61 mm higher) and sits 4.95 mm right of the board centre. A/B follow the GBA convention with A at the upper right (SW4 at 10°, A-B line at 29.1°). The D-pad, A/B and SELECT/START clear the outlines of the official AGB rubber pads, found by a raster search of the front. The roller moves 11.25 mm up the right edge; the main controller and its support parts move as a group above the screen. The 3D model on the site now shows parts at their package size and the official AGB rubber pads and caps.
- **2026-12-21** · Revision **R15**: the PCB is synchronised with the V4 schematic (286 to 308 parts). The screen moves 2.00 mm to the right at unchanged height, SELECT/START align with the screen axis at X = 44.799 mm, and the rear mechanical parts follow the R13 assembly model. V3 copper, regions and plane splits are removed. The remaining 160 parts are placed automatically. Routing has not started.

## Downloads

| File | Contents |
|---|---|
| [`YaKa-v4.0-R16.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R16.epro2) | V4 schematic and R16 placement, ready to open in JLCEDA Pro 4.1 or later. |
| [`plan-r16.json`](drafts/R16/plan-r16.json), [`moves-r16.csv`](drafts/R16/moves-r16.csv) | Coordinates of all parts, and the parts moved in R16 with the reason for each anchored part. |
| [`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | The previous revision, kept for comparison. |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | The delivered project: V4 schematic with the V3 PCB, not yet synchronised. |

SHA-256 checksums are listed on the [downloads section](https://anetresearch.github.io/ANetCardPCB/#downloads) of the site.

## Layout

| Item | R16 |
|---|---|
| Board | 85.598 × 53.975 mm, 4 layers, 45° chamfer at the upper-left corner |
| Screen | Module centre (47.75, 32.25) mm: 0.50 mm above the delivered project, 12.03 mm from the top edge, 4.95 mm right of the board centre. The original height has no feasible arrangement of the official AGB pads; 0.50 mm is the lowest. |
| A/B | SW4 at (71.25, 13.5) mm, 10°: A (WAKE_A) at the upper right, A-B line at 29.1° |
| D-pad | SW1 at (15.0, 19.0) mm, upright |
| SELECT/START | Contact group centred on X = 47.75 mm, the screen axis |
| Right edge | Roller centre (81.75, 29.25) mm, 11.25 mm up the edge, rim 3.35 mm beyond it; BOOT/RESET above the A/B pad |
| Rear side | Battery 60.5 × 32.5 mm and speaker 35 × 20 mm areas kept free; TF socket and audio jack open towards the top edge; motor and battery socket as in R15 |
| Remaining parts | The main controller, flash and their support parts move as a group above the screen; the other parts are placed by raster legalisation, and support parts follow their IC |
| Key set | Official AGB rubber pads (outlines from the footprint keep-outs), D-pad cap, A/B caps and one-piece SELECT/START |

Coordinates are in millimetres from the lower-left corner of the board, X to the right and Y up.

## Workflow

1. Download the current revision from the site.
2. Edit it in JLCEDA Pro and export an `.epro2`.
3. Commit the file to `incoming/`, or attach it to an issue, with a note on the intent.
4. The tool chain compares it semantically with the current revision, folds the changes into the placement plan, regenerates the revision from the delivered project, runs DRC and updates the site.

Regenerating a revision requires the JLCEDA Pro client on Linux with a virtual display:

```sh
python3 drafts/R16/make_plan.py
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R16/plan-r16.json drafts/R16/cleanup-r16.json out YaKa-v4.0-R16
python3 tools/site/build_site.py --out build/site
```

## Repository layout

| Path | Contents |
|---|---|
| `original/` | The delivered project and its SHA-256. Never modified. |
| `design/` | The current revision as an `.eprj3` folder project, for file-by-file review. |
| `drafts/R16/` | Current revision: front-layout search, generator, placement plan, clean-up list, mechanical areas, exported project, DRC report and notes. |
| `drafts/R15/` | Previous revision, kept for comparison. |
| `drafts/R14/` | Superseded tool-chain draft, kept for the record. |
| `tools/eda/` | Offline readers, geometry, legalisation and rendering (Python); headless editor scripts (JavaScript); `build.sh`. |
| `tools/site/`, `site/` | Site generator, 3D model data generator, STL converter, templates and static assets (three.js r170 vendored under `site/static/vendor/three`; the AGB A/B cap mesh under `site/static/models`). |
| `docs/` | Sphinx documentation. |

## Documentation

The documentation is written with Sphinx and the Read the Docs theme. Start at [docs/index.rst](docs/index.rst):

- [Overview](docs/intro/overview.rst), [downloading and opening the project](docs/intro/download.rst), [workflow](docs/intro/workflow.rst)
- [Layout goals and mechanical constraints](docs/topics/layout.rst), [R16 design notes](docs/topics/r16.rst), [R15 design notes](docs/topics/r15.rst)
- [Project file format](docs/topics/file-format.rst), [placement legalisation](docs/topics/placement.rst), [headless editor](docs/topics/headless.rst), [project site](docs/topics/site.rst)
- [Tool reference](docs/reference/tools.rst), [design rules](docs/reference/rules.rst), [revision history](docs/news.rst)

Build locally with `pip install -r docs/requirements.txt` and `make -C docs html`.

## Licence

Hardware design files are licensed under [CC BY-SA 4.0](LICENSE). The D-pad, A/B and START/SELECT contact geometry derives from [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB) (CC BY-SA 4.0). Code under `tools/` and the site generator are licensed under [Apache-2.0](tools/LICENSE); the vendored three.js is MIT-licensed. See [NOTICE](NOTICE) for attributions.
