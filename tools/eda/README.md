# tools/eda

Utilities for reading JLCEDA Pro project files offline, legalising a placement, and driving the
editor (lceda-pro 4.1.128) headlessly. The full description is in `docs/topics/` and
`docs/reference/tools.rst`; this file is a short index.

Run the Python tools with plain `python3` (numpy and Pillow are required).

## Offline

| Script | Purpose |
|---|---|
| `epru.py` | Reader for the log format inside `.epro2` / `.eprj3` sources. Keeps the record with the highest ticket per `(type, id)`; an empty body marks a deletion. |
| `extract.py <file.epru> <outdir>` | Component tables of the PCB and the schematic, and their designator and footprint differences. |
| `semdiff.py <a> <b>` | Semantic comparison: PCB components, pad nets, tracks, vias, pours, regions, schematic instances and wires. The editor rewrites every source file when a project is opened, so a textual diff is not meaningful. |
| `geom.py` | Footprint and component geometry (pads, silkscreen, component shape, keep-outs, slots), board outline, nets and device information. |
| `layout.py check <file.epro2> --zones <zones.json>` | Conflict check: body overlap, keep-outs, mechanical zones, board edge. As a library: `Layout.legalise`, an FFT-based search for the nearest legal position. |
| `plot.py <file.epro2> <out.svg> [--plan] [--zones] [--axis] [--view front\|back]` | Front or back SVG view; each component is a `<g>` with `data-des` and related attributes. |
| `render_svg.py` | Earlier front-view renderer, kept for comparison. |

Coordinates are millimetres from the lower-left board corner, X right, Y up. For a bottom-side
component the local Y axis is negated before rotation; this matches the pad positions returned
by `PCB_PrimitiveComponent.getAllPinsByPrimitiveId`.

Each component has two outlines. The physical outline (pads, component shape, silkscreen) is
checked against other parts, mechanical zones and the board edge. The extent (every primitive on
every layer, strokes included) reproduces the bounding box returned by
`pcb_Primitive.getPrimitivesBBox`, which the editor's DRC checks against keep-out regions.

## Editor scripts (`js/`)

Run with `lceda-pro invoke --session <id> --code-file <file> --args '<json>'`.

| Script | Arguments | Purpose |
|---|---|---|
| `import.js` | `src`, `dest` | Import an `.epro2` as an `.eprj3` folder project. The client reads only whitelisted roots (temporary directory, `~/LCEDA-Pro/projects`). |
| `eco.js` | none | Update the PCB from the schematic without confirmation and report added and removed designators. |
| `apply-plan.js` | `plan`, `clearRouting`, `label` | Move components according to a placement plan inside one command group, rolling back on error. |
| `cleanup.js` | `pours`, `regions`, `polylines`, `strings`, `fills`, `rebuild` | Delete the listed primitives, optionally rebuild all copper regions, then save. |
| `drc-summary.js` | none | Run `checkDetailed`; count items per rule and map each item to its designators. |
| `render.js` | `dir`, `name` | Zoom to the board outline and save a screenshot. |
| `export.js` | `name`, `dir` | Export the open project as `.epro2` (`dir` must end with `/`). |
| `drc-keepout.js`, `bbox.js`, `sw2-ab.js` | see source | Debugging aids. |

## Build

```sh
WORK=/tmp/<dir> tools/eda/build.sh <original.epro2> <plan.json> <cleanup.json> <out_dir> <name>
```

Import, open, update from the schematic (the build stops if nothing changed), apply the plan,
clean up, DRC and screenshot, export. `RESUME_SID` and `RESUME_PRJ` resume an open session.
If the update from the schematic takes minutes and reports failure, run `lceda-pro stop` and
build again.

## Host setup

- Client: `~/.local/opt/lceda-pro` (4.1.128), launcher `~/.local/bin/lceda-pro`, which sets
  `DISPLAY=:99` and `ELECTRON_DISABLE_SANDBOX=1`.
- Virtual display: `systemctl --user status lceda-xvfb.service` (Xvfb :99, 1920×1080×24).
- Run mode: offline (`lceda-pro mode query`).
- Wait for `eda.dmt_Project.waitForReady()` after `open --path` before calling project-level APIs.
