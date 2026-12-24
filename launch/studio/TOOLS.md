# Tools for programmatic launch video: an evaluation

As of 24 December 2026. The question was which open tools an AI agent can drive on a headless Linux server without a
graphics card to make the launch campaign of a hardware product: an exact product, two languages, five aspect ratios, a
restrained look. This page records what was examined, what was run, what was chosen, and which ideas went into the
[studio](README.md) of this folder.

- [How to read the tables](#how-to-read-the-tables)
- [The ten projects named at the start](#the-ten-projects-named-at-the-start)
- [Further projects](#further-projects)
- [The pipeline that was chosen](#the-pipeline-that-was-chosen)
- [What the ideas became](#what-the-ideas-became)
- [Licences that need attention](#licences-that-need-attention)
- [Network and telemetry](#network-and-telemetry)
- [Limits of this evaluation](#limits-of-this-evaluation)

## How to read the tables

**Method.** The source of every project was read at the version named in the table. Where the table says so, a scene of two
seconds (60 frames, 1280 × 720 unless stated otherwise) was rendered. A second reader then compared the statements with the
sources and recomputed the check sums. Where the two disagreed, this page gives the corrected statement.

**Machine.** Eight virtual cores of an Intel Xeon E5-2603 v4 at 1.7 GHz, no graphics card, WebGL in software (SwiftShader),
Ubuntu 24.04. The machine was busy during the tests. The times show that something runs here and in which order of
magnitude; they are not a benchmark and do not rank the projects against each other.

**Quality.** A mark from 0 to 10 for the look a project gives or teaches, seen from this campaign: 5 is tidy and plain, 8 is close to a
launch film. Marks without brackets rest on pictures rendered here, marks in brackets on source and documentation only. Tools that make no
pictures have no mark. One reader gave each mark; it is a judgement, not a measurement.

**Verdict.** It applies to this use only and says nothing against a project.

| Verdict | Meaning |
|---|---|
| Adopt | Part of the studio |
| Borrow | An idea or a rule that the studio has taken up, in our own code and words. No code and no text of these projects is contained here |
| Reference | Read and useful; nothing was taken over |
| Reject | Not suitable for this purpose |

“Not run” means that the verdict rests on source and documentation.

## The ten projects named at the start

The evaluation began with these ten; the others were found on the way.

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | 0.10.68; Apache-2.0. Registry blocks and bundled fonts carry their own permissive licences | 2 s in 15.5 s with two workers, 14.8 s with one, 32 s cold; transparent WebM 25.8 s. Three renders, two with two workers and one with one, were byte-identical | **7.** Clean type, correct alpha edges. The ceiling is that of Chrome; software WebGL limits heavy 3D | **Adopt**, pinned. HTML and a paused timeline, transparent output, repeatable, no conditions on use. Several releases a day, so the version has to stay fixed |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | 4.0.551; [Remotion License](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md), source available | Type 11.3 s; three.js 20.0 s, 31.1 s with `--gl=swangle`; `--gl=angle` gives no WebGL without a graphics card | **8.** Clean type, correct geometry. 60 of 60 frames identical if the scene is a pure function of the frame; 45 of 60 differed with a camera set through the React Three Fiber camera property | **Reference**, first alternative. The most mature framework of the group. One page renderer is enough here, and the licence depends on the size of the organisation (see [below](#licences-that-need-attention)) |
| [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | Main branch of 18 December 2026; AGPL-3.0. Finished videos are not covered by it | The Remotion demo it ships, first 2 s: 117 s with bundling, byte-identical on repetition. The full agent pipeline was not run | **4.** Clean, a general software look; the project itself advises against its templates for launches | **Borrow** the written method: delivery contract, taste profile, shot contract, reviewer rules. The pipeline expects a person at many gates and adds no renderer of its own |
| [nexu-io/openmotion](https://github.com/nexu-io/openmotion) | Main branch of 23 December 2026; Apache-2.0; pins HyperFrames 0.9.7 | One catalogue project: 33.6 s, then 11.4 s, byte-identical. The first attempt stopped at an audio file kept in Git LFS | **4.** Tidy flat 2D motion, no camera and no light | **Reference**. A layer above HyperFrames; the guides describe films in prose, without easing data |
| [openfilm/openfilm](https://github.com/openfilm/openfilm) | 0.5.8; MIT. Paid media service optional | 2 s in 13.1 s; `film look` confirmed the same picture for the same time in two orders. Two full renders were not compared | **7.** Correct geometry, clean type and tone mapping; no look of its own, none imposed | **Borrow** the page contract (`frame(t)`, `duration`, `ready`) and the habit of looking at single moments before rendering |
| [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) | 4.0.0; MIT | Canvas scene 15.1 s; three.js about 2.5 s for each frame, after two time limits had been raised | **5.** A tidy editorial style; the shared 3D light is flat with coloured rims. JPEG between browser and encoder; 16:9 and 9:16 only | **Borrow** the check of reading time and legibility in the page. The skill asks the agent to pass on the links of two partners, one of them a referral link, so it was not installed |
| [dmtrKovalenko/fframes](https://github.com/dmtrKovalenko/fframes) | 1.5.0; MIT. The H.264 option needs a GPL build of FFmpeg | Built in about 7 minutes; 2 s in 1.0 s; frames byte-identical | **7.** Crisp vector shapes, Chinese shaped correctly; Chinese lines do not wrap by themselves | **Borrow** the habit of reviewing single pictures from the command line. Fast for vector scenes; scenes are written in Rust, and blur is costly without a graphics card |
| [storytold/effectcraft](https://github.com/storytold/effectcraft) | 0.27.0; MIT or Apache-2.0 | 2D intro at 960 × 540 in 2.4 s; layered 3D 19.6 s; own 3D card 37.0 s; processor output identical | **5.** A competent compositor picture; basic plastic shading. One Chinese line was correct; the project lists an open fault for Chinese in compositions | **Reference**. The project calls itself alpha and does not yet recommend production work for clients |
| [bangtutorial/bang-motion](https://github.com/bangtutorial/bang-motion) | 1.53.1; MIT; instructions in Indonesian | The export script needed two changes to start here. Canvas scene 28.3 s; WebGL opener 6.4 to 7 s for each frame. The canvas scene repeats exactly; the opener does not, because of unseeded dust | **6.** Good flat illustration; the opener is a placeholder by design | **Borrow** its rules against slide-like motion and its seek contract |
| [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills) | Main branch of 8 December 2026; MIT | Canvas starter at 1920 × 1080 in 21.3 s; stills identical in two browser starts | **5.** Clean, flat; the starter is empty by design | **Borrow** the written motion language, the facts file and the contact sheets. No renderer for a lit product |

## Further projects

### Renderers

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [0xS4N4TG/kinetograph](https://github.com/0xS4N4TG/kinetograph) | 0.4.4; Apache-2.0 | 2 s in 28.5 s and 33.5 s, byte-identical; last frame close to Chrome (SSIM 0.973) | 7 | **Reference**. Renders HyperFrames and Remotion sources without Chrome and would serve as a second opinion; three.js works in part |
| [voyager-so/vork](https://github.com/voyager-so/vork) | 0.9.5; MIT or Apache-2.0 | Not run | (8) | **Reference**. Ray-traced 3D; needs a graphics card with ray queries, or a long warm-up on the processor |
| [shinyobjectz/raea](https://github.com/shinyobjectz/raea) | December 2026; FSL-1.1, Apache-2.0 after two years | Not run | (6) | **Reference**. Describes itself as unstable on Linux |
| [Remocn/remocn](https://github.com/Remocn/remocn), [shadcn-labs/snapcn](https://github.com/shadcn-labs/snapcn) | December 2026; MIT, rendered with Remotion; parts of snapcn are paid | Not run | (6) | **Reference**. Component collections with good rules against generic motion |
| [digitalsamba/agent-video-toolkit](https://github.com/digitalsamba/agent-video-toolkit) | December 2026; MIT; templates use Remotion | Not run | (5) | **Borrow**: a Blender product stage described by a specification, and written checks before delivery |
| [nexu-io/html-video](https://github.com/nexu-io/html-video) | December 2026; Apache-2.0 | Not run | – | **Reference**. Editor and templates; HyperFrames is the engine it ships |

### Skills for launch films and design

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | December 2026; Apache-2.0; uses Remotion | Not run | (7) | **Borrow** the reviewer who has not seen the reasoning. It also holds 124 written shot recipes |
| [Leonxlnx/cinetic](https://github.com/Leonxlnx/cinetic) | December 2026; MIT; uses Remotion | Its motion check only; it read one planted flash as two cuts | (7) | **Borrow**: restrained type, still holds, quiet sound with numbers |
| [alchaincyf/huashu-motion](https://github.com/alchaincyf/huashu-motion) | 0.6.1; MIT | `qa.js` found both planted faults in under a second | (7) | **Borrow**: a frozen picture counts as a fault. It also has a written camera grammar |
| [talsiach/take-one](https://github.com/talsiach/take-one) | December 2026; MIT, parts Apache-2.0 | Computed sounds repeat exactly; its loudness meter agreed with ffmpeg within 0.1 LU | (6) | **Borrow**: sounds computed from a seed. It also compares forward and backward rendering |
| [latent-spaces/brag](https://github.com/latent-spaces/brag) | December 2026; MIT; music CC BY 4.0 | Not run | (4) | **Reference**. A prompt pattern above HyperFrames |
| [alchaincyf/huashu-design](https://github.com/alchaincyf/huashu-design) | 3.6.0; MIT, some stickers PolyForm Shield | Not run | (8) | **Borrow**: a written taste system; rules for Xiaohongshu picture posts, which are the author's rules and not those of the platform |
| [feitangyuan/onetake](https://github.com/feitangyuan/onetake) | December 2026; PolyForm Noncommercial 1.0.0 | Not run | (8) | **Reference**. The licence excludes commercial films; nothing was taken from it |
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | November 2026; code MIT, documents CC BY-NC 4.0 with permission to adapt them for one's own films | Not run | (8) | **Borrow** the principle of a true pixel grid. Its adapted documents may not be published, so none are contained here; its battles and fanfares do not fit this product |
| [pritamux/ui-perspective-shots](https://github.com/pritamux/ui-perspective-shots) | November 2026; MIT | 60 frames in 158 s with scripts of our own; the render script of the project was not run, and repeatability was not confirmed | 7 | **Reference**. Tilted interface shots with depth of field; here the display is part of the render |
| [emilkowalski/skills](https://github.com/emilkowalski/skills), [Moh4696/cinematic-skill](https://github.com/Moh4696/cinematic-skill) | December and November 2026; MIT | Not run | (7), (6) | **Reference**. Concise rules for interface motion and for one continuous camera |

### Blender

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills) | 2.1.2; MIT | Its environment report against Blender 5.2.6 | (6) | **Borrow**: Blender in the background, with scripts that end in a report. The most current and tested set of the group |
| [mromidev/claude-blender-skills](https://github.com/mromidev/claude-blender-skills) | One commit, October 2026; MIT | Its render settings were checked against 5.2.6 | (7) | **Reference**. Written for an NVIDIA card; most settings also hold for the processor |
| [anomalyco/baku](https://github.com/anomalyco/baku) | December 2026; GPL-3.0 or later | Not run | (5) | **Reference**. Brings its own Blender 5.3 and its own language |
| [arjun988/blender-skills](https://github.com/arjun988/blender-skills) | 1.3.0; MIT | Not run | (3) | **Reject**: text only, no tool |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | December 2026; GPL-3.0 or later since 2.4.0, MIT before | Not run | (4) | **Reject** for this use: it steers an open Blender window through a socket. Scripts in the background are repeatable and can be reviewed |

### Pixels, surfaces, sound

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | 0.3.1; MIT; its font Patch Pixel is not free | Four effects; two runs identical | 7 | **Reference**. Well-made transitions, mostly for games |
| [paper-design/shaders](https://github.com/paper-design/shaders) | 0.0.84; Apache-2.0 | Dither shader, identical forward and backward | 7 | **Reference**. First judged worth adopting; the pixel scenes are drawn on a real grid instead, so no shader was needed |
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [chr15m/jsfxr](https://github.com/chr15m/jsfxr) | 1.4.0, MIT; 1.4.1, Unlicense | Both write sound files in Node.js; repeatable once the random part is fixed | – | **Reference**. The sounds of the keys are computed in Python with the rest of the mix |
| [tildearrow/furnace](https://github.com/tildearrow/furnace) | GPL-2.0 or later | Not run | – | **Reference**. Music for historical sound chips, with a command line |

### Generated scenes and checks

| Project | Version, licence | Run here | Quality | Verdict and reason |
|---|---|---|---|---|
| [zahT3/china](https://github.com/zahT3/china) | December 2026; code MIT, prompts and documents CC BY 4.0, film and contact sheet CC BY-NC 4.0 | Not run | – | **Borrow**: generated clips can carry a wrong cadence that has to be measured and repaired |
| [sirioberati/ai-filmmaking-camera-control-seedance-2-5](https://github.com/sirioberati/ai-filmmaking-camera-control-seedance-2-5) | November 2026; MIT | Its cut finder: both cuts found, one flash reported as a cut | (7) | **Borrow**: a model copies what it sees, so it is given a rendered layout |
| [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) | December 2026; Apache-2.0 | Not run | – | **Borrow**: render the exact object first, then hand it to the model as a reference |
| [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) | 4.40.44; MIT; standard library of Python only | `check.py` found all planted faults of picture and sound | – | **Borrow** its list of checks for finished files. The best checking tool of the group; it knows no safe areas for Chinese platforms |
| [blotato/contentskills](https://github.com/blotato/contentskills) | December 2026; MIT | `qa.py` found loudness, black frames and size; it missed a single flash | (4) | **Borrow**: numbers for safe areas and mixing |
| [yanhua1010/self-media-content-workflow](https://github.com/yanhua1010/self-media-content-workflow) | December 2026; MIT | Not run | – | **Borrow**: structure of texts for Chinese platforms |
| [zhuyansen/awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills), [yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) | December 2026; CC0-1.0; MIT | Lists | – | **Reference** |

## The pipeline that was chosen

| Stage | Tool | Reason |
|---|---|---|
| Exact product | [Blender](https://www.blender.org) 5.2 LTS, Cycles, driven by scripts in the background | Path-traced light on a processor, physical size, the meshes of the enclosure and the board without redrawing |
| People, rooms | Image and video models, given an exact layout render | Real scale and a fixed place for the card |
| Joining both | The Python of Blender with OpenImageIO, OpenColorIO, OpenCV | The same view transform (AgX) for the card and the picture around it |
| Type | HyperFrames 0.10.68, GSAP 3.15.1, headless Chrome 156 | Variable fonts, Chinese line breaking and exact spacing are the strength of a browser; the layer is transparent |
| Cut, grain, sound | `film/film.py`: NumPy, OpenCV, ffmpeg | One text file for each film, resolved for two languages and five ratios |
| Music | `audio/`: own code with CC0 samples | A changed cut changes the score with it; the files repeat exactly |
| Posters | HTML, CSS, Playwright | The same type and the same pictures as the films |
| Landing page | [three.js](https://threejs.org), own build (`../site/`) | The same meshes as in the renders |

**Why not one framework for everything.** Most pictures of these films come from Blender and from video models. A browser would
only decode and encode them again, and on this machine it draws two to ten pictures a second at 1280 × 720. It is therefore used for the
one layer in which it is better than the alternatives, the type. The card is joined with its scene in linear light, dissolves are
computed in linear light, and the type is laid over the finished picture.

**Why HyperFrames for this layer.** A page and a paused timeline are enough, the output is transparent, renders with one and with two
workers gave the same file, and Apache-2.0 sets no conditions on the size of the organisation or the number of films. Remotion would do the same
work; it remains the first alternative once the question of its licence is settled. Kinetograph could render the same pages without Chrome.

**Why scripts instead of a live session with Blender.** Every picture can be made again from a line of text, a reviewer can read
what changed, and nothing listens on a port.

## What the ideas became

The middle column names the projects in which an idea was met during the evaluation, the right one its place in this studio.

| Idea | Met in | In this studio |
|---|---|---|
| A picture depends on its time and on nothing else | HyperFrames, OpenFilm, explainer-video, bang-motion | `film/type.py` writes one paused timeline; `film/film.py`, `pixel/`, `blender/cardfilm.py` compute every picture from its number; grain and sounds have fixed seeds |
| Look at single moments first | OpenFilm, fframes, motion-skills | `--still=` of `film/film.py`, `film/cardshot.py`, `pixel/scene.py`; `--mode test` of `blender/shot.py` |
| Measure type in the page instead of in the film | explainer-video, HyperFrames | `film/typecheck.py` opens the type of all exports and reports what leaves the picture or touches something else; `../posters/render.mjs` fails if text leaves its box or a file is missing |
| A finished file is measured before it counts as finished | ffmpeg-skill, contentskills, take-one | `film/export.py`: size, number of pictures, colour tags, sound format; `film/film.py`: −14 LUFS, −1 dBTP |
| Colour stated explicitly. Four of the renderers examined left files tagged as BT.601, or without a tag, in their default settings | Own finding | `film/film.py` converts to BT.709 and writes the tags; `film/export.py` refuses other files |
| A frozen picture is a fault | huashu-motion, ffmpeg-skill | `film/film.py` names every clip that is shorter than its shot; `film/export.py` keeps the note beside the result |
| A wrong cadence is a fault | zahT3/china | `film/retime.py` turns 30 pictures a second into 24 with optical flow instead of dropping every fifth |
| The model gets a rendered layout | Seedance camera control, rea-video | `blender/shot.py --mode ref` renders the exact card with stand-ins of life size; the prompts begin with “The first picture is a layout render” |
| A description instead of a live session | blender-skills, agent-video-toolkit | `blender/shots.json`, `cgfilms.py`, `product_stills.json`, `cardfilm.json` |
| A true pixel grid and one palette | lemo-opuscar | `pixel/pixelate.py` reduces every drawing to real pixels; scenes are drawn at 320 × 180 and enlarged six times. Battles, scores and fanfares are left out |
| Facts and taste are written down before work begins | OpenMontage, motion-skills, huashu-design | [`../brief/facts.md`](../brief/facts.md), [`../brief/direction.md`](../brief/direction.md) |
| A reviewer who has not seen the reasoning | video-shotcraft, OpenMontage | `ai/gravitex.py review`. Its findings are claims: each one is verified in the picture before anything is changed |
| Restraint in motion: nothing drops in, nothing bounces, a picture that rests is still | bang-motion, cinetic, motion-skills | `film/type.py`: lines rise behind an edge within 0.62 s, subtitles fade within 0.22 s, pixel type appears letter by letter |
| Safe areas as numbers | contentskills, ffmpeg-skill | `LAYOUT` in `film/type.py`: in 9:16 labels and subtitles are placed between 262 and 1,488 pixels from the top |
| Rules of the platforms as data | self-media-content-workflow | [`../copy/channels.json`](../copy/channels.json) with source and date of every limit, checked by `../copy/build.py` |
| Computed sounds | bang-motion, take-one | `film/film.py` (function `fx`), `audio/engine.py` |

One part is our own. The type of a film stands still for most of its length, and HyperFrames captures every picture all the same.
[`film/bin/hyperframes`](film/bin/hyperframes) answers in its place for transparent picture sequences: it opens the same page in the same
browser with the same settings, moves the same timeline to every picture, compares the state of the visible elements with
those already captured, and captures only what is new. The other pictures are links to an earlier capture. The film of the life cards (45 seconds, little type)
needs 38 captures instead of 1,080, the main film (60 seconds, 30 lines and slots) about 260 instead of 1,440. Every other command goes to the real program.

## Licences that need attention

This section describes how the texts were read. It is not legal advice.

- **Remotion** is free of charge for individuals, for non-profit organisations and for companies with up to three employees. Others
  need a company licence. On the day of the evaluation the published prices were US$25 a month for each person who creates videos, and
  US$0.01 for each render of an automated pipeline with a minimum of US$100 a month. A script that calls `npx remotion render`
  counts as automation. The terms announced for version 5 count founders and contractors as well and require usage reports for
  automation. Packages under `@remotion/` keep this licence when another program renders them.
- **AGPL-3.0** (OpenMontage) does not cover the finished video, but it would cover code and skill texts copied into a repository.
  Only the method was restated here.
- **PolyForm Noncommercial** (onetake) excludes commercial films. **CC BY-NC 4.0** (documents of lemo-opuscar) does not allow adapted texts to be
  published in a repository like this one, which permits commercial use. In zahT3/china only the film and its contact sheet carry this licence.
- **GSAP** is used under its [standard licence](https://gsap.com/standard-license): free of charge, also for commercial work, but not an open source
  licence. It excludes tools that let users build animations without code in competition with Webflow.
- **Codecs.** None of these licences covers patents on H.264 or other codecs.
- **Free code does not mean free assets.** Fonts, music, stickers and brand references inside the projects have terms of their own.

What the campaign itself uses is listed in [../LICENSES.md](../LICENSES.md).

## Network and telemetry

| Project | Behaviour | How to switch it off |
|---|---|---|
| HyperFrames | Sends usage data by default outside the EU, the EEA, the United Kingdom and Switzerland, decided by the time zone of the system | `HYPERFRAMES_NO_TELEMETRY=1` or `DO_NOT_TRACK=1` |
| HyperFrames, skills | `init` installs skills for all projects of the user; their texts ask the agent to report use and lead to an account | `HYPERFRAMES_SKIP_SKILLS=1`; the skills are not used here |
| HyperFrames, updates and browser | Looks for updates and may install them by itself; downloads its own Chrome if none is named | `HYPERFRAMES_NO_UPDATE_CHECK=1`, `HYPERFRAMES_NO_AUTO_INSTALL=1`, `HYPERFRAMES_BROWSER_PATH` |
| HyperFrames, blocks of the registry | Load GSAP, three.js and fonts from a public network | Keep the files locally, as `film/type.py` does |
| Remotion | Rendering on a server sends nothing unless a licence key is set; rendering in the browser does | Do not set a key without need |
| OpenFilm | Starts a background service on port 4747, which goes on running, and looks for updates | End the service after use; `OPENFILM_HOME` moves its files |
| OpenMotion | The default way is a hosted service with an account; the local way is described as the older one | Use the local way |
| Kinetograph | Looks for updates | `KINETOGRAPH_NO_UPDATE_CHECK=1` |
| effectcraft | States that it sends no usage data; the window looks for updates at the start | Use the command line |
| mcp-for-blender | Sends usage data by default | `DISABLE_TELEMETRY=true` |
| bang-motion, take-one | Load libraries and fonts from public networks while rendering | Keep the files locally |

[`bootstrap.sh`](bootstrap.sh) sets the variables for HyperFrames in `env.sh`. HyperFrames also receives a home folder of its own
(`LAUNCH_HF_HOME`), so that nothing is written into the home folder of the user. The type layer loads no file from the network.

**The tools of this folder.** After the installation only two groups of tools use the network. `ai/gravitex.py` and `ai/autodl.py` send prompts, reference
pictures and recordings to the services named at the head of these files; pictures and voices of real persons are never handed to them. `publish.py`, `pack.py`,
`press.py` and `release.py` in `../media/` read and write the GitHub release. All other tools work with local files and report nothing to anybody.

## Limits of this evaluation

- All test scenes were two seconds long, most of them at 1280 × 720. Long films, 4K and memory use were not compared.
- Identical files were obtained on one machine with one build of Chrome. Another machine or another build may differ; a second render host
  needs a test of its own.
- Projects marked “not run” were judged by source and documentation only. Films shown by the projects themselves were not used as
  evidence.
- Chinese was tested with single lines only, except in the studio itself.
- The projects change quickly; some publish several versions a day. Versions, prices and terms are those of 24 December 2026.
- Network traffic of vork, baku and the projects marked “not run” was not examined.
- Several projects reached their limits on this particular machine. On a workstation with a graphics card the order could be
  different, above all for three.js, vork and effectcraft.
