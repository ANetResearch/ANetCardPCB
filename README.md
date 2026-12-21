<!-- GitHub renders a single README per repository. Keep README.md and README.zh-CN.md in step. -->
<p align="right">
  <strong>English</strong> | <a href="./README.zh-CN.md" hreflang="zh-CN">简体中文</a>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r15-overview.png" alt="ANet Card PCB, revision R15, front and back views" width="100%"></a>
</p>

<p align="center">
  <strong>Main board of ANet Card: a handheld layout with the screen in the centre, the D-pad on the left and A/B on the right.</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="Revision R15" src="https://img.shields.io/badge/revision-R15-E93024?style=flat-square"></a>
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

**ANet Card PCB** holds the main board of [ANet Card](https://github.com/ANetResearch/ANetCard) (YaKa v4.0) and the tool chain that produces its layout. The board follows a handheld arrangement: the screen sits in the centre of the front, the D-pad on the left, A/B on the right, and SELECT/START below the screen on its vertical axis. The project is kept in JLCEDA Pro (`.epro2`). Each revision is regenerated headlessly from the delivered project, checked with the editor's own DRC, and published on the [project site](https://anetresearch.github.io/ANetCardPCB/) with a WebGL 3D model of the board, an interactive layout viewer and downloadable project files.

## Latest news

- **2026-12-21** · Revision **R15**: the PCB is synchronised with the V4 schematic (286 to 308 parts). The screen moves 2.00 mm to the right at unchanged height, SELECT/START align with the screen axis at X = 44.799 mm, and the rear mechanical parts follow the R13 assembly model. V3 copper, regions and plane splits are removed. The remaining 160 parts are placed automatically. Routing has not started.

## Downloads

| File | Contents |
|---|---|
| [`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | V4 schematic and R15 placement, ready to open in JLCEDA Pro 4.1 or later. |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | The delivered project: V4 schematic with the V3 PCB, not yet synchronised. |
| [`plan-r15.json`](drafts/R15/plan-r15.json), [`moves-r15.csv`](drafts/R15/moves-r15.csv) | Coordinates of all parts, and the parts moved in R15 with the reason for each anchored part. |

SHA-256 checksums are listed on the [downloads section](https://anetresearch.github.io/ANetCardPCB/#downloads) of the site.

## Layout

| Item | R15 |
|---|---|
| Board | 85.598 × 53.975 mm, 4 layers, 45° chamfer at the upper-left corner |
| Screen | Module centre (44.799, 43.36) mm: 2.00 mm right of R13, height unchanged |
| SELECT/START | Contact group centred on X = 44.799 mm |
| D-pad, A/B | R13 positions |
| Rear side | Battery 60.5 × 32.5 mm and speaker 35 × 20 mm areas kept free; TF socket and audio jack open towards the top edge; roller centre (81.75, 18.00) mm, rim 3.35 mm beyond the right edge |
| Motor and sockets | Motor body at the R13 position, its 18.5 mm lead ending where the battery socket was; the battery socket moves to the former speaker-socket area and the speaker socket to the rear-right pocket |
| Remaining parts | 160 parts placed by raster legalisation with 0.25 mm clearance, keep-outs and mechanical areas respected |

Coordinates are in millimetres from the lower-left corner of the board, X to the right and Y up.

## Workflow

1. Download the current revision from the site.
2. Edit it in JLCEDA Pro and export an `.epro2`.
3. Commit the file to `incoming/`, or attach it to an issue, with a note on the intent.
4. The tool chain compares it semantically with the current revision, folds the changes into the placement plan, regenerates the revision from the delivered project, runs DRC and updates the site.

Regenerating a revision requires the JLCEDA Pro client on Linux with a virtual display:

```sh
python3 drafts/R15/make_plan.py --shift 2.0
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R15/plan-r15.json drafts/R15/cleanup-r15.json out YaKa-v4.0-R15
python3 tools/site/build_site.py --out build/site
```

## Repository layout

| Path | Contents |
|---|---|
| `original/` | The delivered project and its SHA-256. Never modified. |
| `design/` | The current revision as an `.eprj3` folder project, for file-by-file review. |
| `drafts/R15/` | Current revision: generator, placement plan, clean-up list, mechanical areas, exported project, DRC report and notes. |
| `drafts/R14/` | Superseded tool-chain draft, kept for the record. |
| `tools/eda/` | Offline readers, geometry, legalisation and rendering (Python); headless editor scripts (JavaScript); `build.sh`. |
| `tools/site/`, `site/` | Site generator, 3D model data generator, templates and static assets (three.js r170 vendored under `site/static/vendor/three`). |
| `docs/` | Sphinx documentation. |

## Documentation

The documentation is written with Sphinx and the Read the Docs theme. Start at [docs/index.rst](docs/index.rst):

- [Overview](docs/intro/overview.rst), [downloading and opening the project](docs/intro/download.rst), [workflow](docs/intro/workflow.rst)
- [Layout goals and mechanical constraints](docs/topics/layout.rst), [R15 design notes](docs/topics/r15.rst)
- [Project file format](docs/topics/file-format.rst), [placement legalisation](docs/topics/placement.rst), [headless editor](docs/topics/headless.rst), [project site](docs/topics/site.rst)
- [Tool reference](docs/reference/tools.rst), [design rules](docs/reference/rules.rst), [revision history](docs/news.rst)

Build locally with `pip install -r docs/requirements.txt` and `make -C docs html`.

## Licence

Hardware design files are licensed under [CC BY-SA 4.0](LICENSE). The D-pad, A/B and START/SELECT contact geometry derives from [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB) (CC BY-SA 4.0). Code under `tools/` and the site generator are licensed under [Apache-2.0](tools/LICENSE); the vendored three.js is MIT-licensed. See [NOTICE](NOTICE) for attributions.
