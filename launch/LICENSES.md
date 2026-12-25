# Licenses / 授权说明

[中文](#中文) · [English](#english) · [Third-party material](#third-party-material-in-the-finished-pieces) · [Programs](#programs-used-to-make-the-campaign)

## 中文

| 内容 | 授权 |
|---|---|
| 影片、海报、图片、说明书、人生卡片、音乐、音效、字幕，以及文案、计划与创意文字 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans)，与电路板设计文件相同 |
| 本文件夹内的程序与页面代码 | [Apache-2.0](../tools/LICENSE) |
| 字体、图标、采样、材质与其他第三方内容 | 适用各自的许可，见下方英文表格 |
| ANet Card 标志、字标与 ANet 笑脸图形 | 不在授权范围内，只可用于指称本产品 |

- **署名**写作“ANet Card / ANetResearch，CC BY-SA 4.0”，并附许可协议的链接；有修改的，写明修改内容；改作须以相同方式共享。
- **标识与说明须随作品保留**：画面中的“AI 生成”字样、文件内的标识记录、渲染说明与商标说明。单独截取画面时，在说明文字中写明“三维渲染”或“含人工智能生成内容”。
- **生成的内容**：人物、房间、人生卡片与《按 A 继续》的像素场景、配音与环境声由图像、视频和语音模型生成；音效包中的 `tape-record`、`tape-stop`、`glass` 由音频模型录制，其余由程序合成；文字由语言模型协助起草，并按 `brief/facts.md` 核对。产品由设计数据渲染；情景短片例外，场景里的小卡片由视频模型画出，片尾的卡片为三维渲染。
- 影片与图片中的人物均为虚构，不得作为用户、员工或推荐人引用。
- 某个文件另有说明的，以该文件为准。

## English

| Material | License |
|---|---|
| Films, posters, pictures, instruction booklet, life cards, music, sounds and subtitles, and the texts of the brief, the plan and the copy library | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), like the design files of the board |
| Programs and page code in this folder | [Apache-2.0](../tools/LICENSE) |
| Fonts, icons, samples, surfaces and other third-party material | Their own licenses, see the tables below |
| Logo and wordmark of ANet Card, smiley mark of ANet | Not licensed. They may be used to refer to the product |

Where a file carries a statement of its own, that statement applies.

**Credit.** “ANet Card / ANetResearch, CC BY-SA 4.0”, with a link to the license and a note of what was changed. Adapted versions are shared
under the same license.

**Labels and notices stay.** The words “AI-generated” in the picture, the record of origin inside the file (`AIGC`; in pictures also the
IPTC digital source type), the note about renderings and the trademark note are passed on with the piece. In mainland China the rules in force since 1 September 2025
forbid the malicious removal, alteration, forgery or concealment of such labels. Where only a part of a picture is shown, the caption says “3D rendering” or
“AI-generated”.

**What was generated.** People, rooms, the pixel scenes of the life cards and of “Press A to Continue”, voices and room sounds come from image, video and speech
models. Of the sound pack, `tape-record`, `tape-stop` and `glass` were recorded by an audio model, all others are made by a program. Every person is fictional and may not be quoted as a customer, a member of staff or a supporter. Texts were drafted with the help of a language model and
checked against [`brief/facts.md`](brief/facts.md). The product is rendered from the design files of this repository. The scene films are the exception: the small card
inside their scenes was drawn by the video model, and only the closing shot shows the exact one. In some countries generated material is
not protected by copyright. There the license covers what remains: the edit, the type, the music as written, and the rendered product.

**Models used.** Scenes: `gpt-image-2.6-sunburst`, some of them `gemini-nano-banana-3`. Movement: `happywan`, `wan2.7-i2v`. Scene films: MiniMax H3. Speech and room sounds:
`doubao-seed-audio-1.5`, `gemini-3.8-flash-tts`. The prompts are in [`studio/ai/prompts/`](studio/ai/prompts/).

## Third-party material in the finished pieces

| Material | Where it appears | Source | License |
|---|---|---|---|
| 70 recorded notes of piano, strings and glockenspiel from VSCO 2 Community Edition, by Versilian Studios | Music, sounds | [sgossner/VSCO-2-CE](https://github.com/sgossner/VSCO-2-CE) | CC0 1.0 |
| Light of the sets: `studio_small_09`, `wooden_lounge`, `comfy_cafe` | Renders | [Poly Haven](https://polyhaven.com) | CC0 1.0 |
| Wood: `dark_wood`, `wood_table_worn`, `american_walnut_veneer` | Renders | [Poly Haven](https://polyhaven.com) | CC0 1.0 |
| “Ah ! vous dirai-je, maman”, France, 1761 | Tune of the film “Save”; the arrangement is our own | Traditional | Public domain |
| Inter | Latin type, prints of the case | [rsms/inter](https://github.com/rsms/inter) | OFL 1.1 |
| Noto Sans SC, Noto Sans CJK | Chinese type | [notofonts/noto-cjk](https://github.com/notofonts/noto-cjk) | OFL 1.1 |
| Fusion Pixel Font, 12 px, by TakWolf. It contains glyphs of Ark Pixel Font, Cubic 11 and Galmuri | Pixel type | [TakWolf/fusion-pixel-font](https://github.com/TakWolf/fusion-pixel-font) | OFL 1.1 |
| Lucide icons, some of them from Feather | Pages on the display of the card; signs of the campaign page and of the page of the product | [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | ISC, MIT |
| Contact geometry of the keys on the board, from OpenTendo-AGB | Pictures that show the board | [Redherring32/OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB) | CC BY-SA 4.0 |

Board, enclosure and the parts they rest on are covered by the [NOTICE](../NOTICE) of this repository. The renders show the key set drawn for this enclosure;
the third-party key cap named there does not appear in them.

This folder contains copies of the following files, each with its license text beside it:

| Folder | Content | License text |
|---|---|---|
| `studio/ui/fonts/` | Inter, complete | `Inter-OFL.txt` |
| `studio/ui/lucide/` | Eleven icons | `LICENSE` |
| `page/fonts/` | Inter, Noto Sans SC and Fusion Pixel, cut down to the characters of the page | `OFL-inter.txt`, `OFL-noto-sans-sc.txt`, `OFL-fusion-pixel.txt` |
| `page/maker/fonts/` | Fusion Pixel, cut down | `OFL.txt` |
| `site/src/assets/fonts/` | Inter and Fusion Pixel, cut down | `OFL-Inter.txt`, `OFL-FusionPixel*.txt` |

`studio/ui/` also holds two files of the [ANet Card](https://github.com/ANetResearch/ANetCard) project, the smiley mark (`smiley.svg`) and the start picture of the display
(`boot.png`). They are not licensed here and may be used to refer to the product. The display pages are drawn again after firmware 0.6.2; the code that draws them,
`studio/ui/screens.js`, belongs to this folder.

Samples, light and wood textures are not stored here. [`studio/bootstrap.sh`](studio/bootstrap.sh) fetches them from their sources and
compares the check sums.

## Programs used to make the campaign

None of these programs is part of this folder. The built page of `site/` contains three.js, morphicons and the decoder of meshoptimizer; it is published with their license texts
in `licenses.txt`. The licenses of the programs do not extend to the films and pictures made with them.

| Program | Version | Used for | License |
|---|---|---|---|
| [Blender](https://www.blender.org) | 5.2.6 LTS | Renders, compositing | GPL-3.0 or later |
| [FFmpeg](https://ffmpeg.org) with libx264 | 6.1 | Encoding, loudness, check of the files | GPL-2.0 or later in this build |
| [Chrome Headless Shell](https://googlechromelabs.github.io/chrome-for-testing/) | 156.0.8078.4 | Type, posters, display pages | BSD-3-Clause and others |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | 0.10.68 | Type layer of the films | Apache-2.0 |
| [GSAP](https://gsap.com) | 3.15.1 | Timeline of the type layer | [GSAP standard license](https://gsap.com/standard-license): free of charge, also for commercial work; not an open source license |
| [Playwright](https://github.com/microsoft/playwright) | 1.57.0 | Control of the browser | Apache-2.0 |
| [three.js](https://github.com/mrdoob/three.js) | 0.170.0, 0.188.0 | Export of the board; page in `site/` | MIT |
| [morphicons](https://github.com/guillermolg00/morphicons) | 2.0.2 | Page in `site/`: the change of one sign into another | MIT |
| [Node.js](https://nodejs.org) | 22 | Scripts | MIT |
| [NumPy](https://github.com/numpy/numpy) | 2.5.5 | Cut, sound, pixels | BSD-3-Clause |
| [OpenCV](https://github.com/opencv/opencv-python), `opencv-python-headless` | 5.1.0.95 | Pictures, optical flow | Apache-2.0 |
| [Pillow](https://github.com/python-pillow/Pillow) | 12.3.0 | Pictures | MIT-CMU |
| [fontTools](https://github.com/fonttools/fonttools), [Brotli](https://github.com/google/brotli) | 4.69.1, 1.2.1 | Font subsets | MIT |
| [PyYAML](https://github.com/yaml/pyyaml), [pypdf](https://github.com/py-pdf/pypdf), [Jinja](https://github.com/pallets/jinja) | 6.0, 6.14.2, 3.1 | Copy library, booklet, campaign page | MIT, BSD-3-Clause, BSD-3-Clause |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform), [esbuild](https://github.com/evanw/esbuild), [meshoptimizer](https://github.com/zeux/meshoptimizer) | 4.5.1, 0.28.2, 1.3.0 | Build of `site/` | MIT |
| [sharp](https://github.com/lovell/sharp) | 0.35.6 | Build of `site/` | Apache-2.0; its library libvips LGPL-3.0 or later |

Projects that were examined and not used are listed in [`studio/TOOLS.md`](studio/TOOLS.md).

## Trademarks

Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is
not affiliated with, sponsored or endorsed by Nintendo. Other names belong to their owners and are used to identify the programs and services concerned.
