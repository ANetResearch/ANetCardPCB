# 存档 / Save

ANet Card 正式发布的宣发内容 · The launch campaign of ANet Card

[中文](#中文) · [English](#english) · [产品页](https://card.agentnetwork.org.cn/) · [Product page](https://card.agentnetwork.org.cn/en/) · [活动页](https://anetresearch.github.io/ANetCardPCB/launch/) · [Campaign page](https://anetresearch.github.io/ANetCardPCB/launch/en/) · [成片与原图 / Masters](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12) · [授权 / Licenses](LICENSES.md)

<img src="page/pictures/hero-zh.jpg" width="640" alt="老厨房的木桌旁，白发的外公看着闭眼唱歌的外孙女；ANet Card 与一盘 1988 年的磁带并排靠着旧录音机，大小相近。图上标有“AI 生成”。 An old kitchen: a white-haired grandfather looks at his granddaughter, who sings with closed eyes; ANet Card and a cassette from 1988 lean side by side against an old recorder.">

## 中文

> 人生没有读档。但可以存档。

ANet Card 是一台随身终端，和一盘磁带差不多大。按下 A，声音写进可以取出的 TF 卡，文件归你；智能体要人点头时，在卡上看清、选好、按 A。产品介绍与等候名单在 [card.agentnetwork.org.cn](https://card.agentnetwork.org.cn/)。

本文件夹收录它正式发布所用的全部内容：事实与创意、计划、文案、影片、海报、页面，以及制作它们的工具。中文与英文各自写成，不是逐句翻译。

### 从哪里开始

| 目的 | 去处 |
|---|---|
| 了解产品，加入等候名单 | [产品页](https://card.agentnetwork.org.cn/) |
| 观看影片、海报与说明书 | [活动页](https://anetresearch.github.io/ANetCardPCB/launch/) |
| 发布一条内容 | [七个步骤](#发布一条内容) |
| 下载影片母版、原尺寸图片与媒体资料 | [Release `launch-2026-12`](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12) |
| 核对一句话能不能说 | [`brief/facts.md`](brief/facts.md) |
| 阅读整个计划 | [`plan/plan.zh.md`](plan/plan.zh.md) |
| 修改或重做 | [下文的说明](#修改与重做)与 [`studio/README.md`](studio/README.md) |

### 一张画面怎样完成

人物、房间与光线可以由模型生成，产品按设计数据渲染。只有十二支情景短片例外：场景里的卡片与人物一起由视频模型画出，片尾的卡片仍是渲染。

<p>
<img src="page/pictures/make-1.webp" width="32%" alt="灰色的布景：椭圆体代替人的头与手，桌上是卡片、磁带和录音机的模型。">
<img src="page/pictures/make-2.webp" width="32%" alt="同一机位的厨房：老人低头说话，桌上卡片的位置是一块空白的轮廓。">
<img src="page/pictures/make-3-zh.webp" width="32%" alt="成片：老人对着桌上的卡片说话，屏幕显示正在录音，旁边是 1988 年的磁带。">
</p>

<sub>一、布景：卡片按设计数据与真实尺寸渲染，人和物由灰色形体代替。二、场景：图像模型据此画出真实的房间，空白处是卡片的位置。三、成片：精确的卡片回到原位，屏幕、灯光与按键随影片的时间变化。</sub>

### 文件夹

| 文件夹 | 内容 |
|---|---|
| [`brief/`](brief/) | `facts.md` 规定可以说什么、不可以说什么，一切文字以它为准；`direction.md` 是创意、分镜与样式 |
| [`plan/`](plan/) | 计划书（中、英）、排期、预算框架与链接规则，由 `make.py` 写出，`check.py` 检查；`unpaid.json` 列出不得用于付费投放的素材 |
| [`copy/`](copy/) | 各平台文案，一条一个文件；`channels.json` 记录各平台的字数与比例，`build.py` 负责检查 |
| [`media/`](media/) | 成品清单 `manifest.json`、字幕、主板 R30 的分层图（`board/`）、[音效包](media/sounds/README.md)（`sounds/`），以及把影片、图片与媒体资料送到活动页和 Release 的脚本 |
| [`posters/`](posters/) | 六个系列的版面源文件：主视觉、生活、人生卡片、说明书、产品、国际系列 |
| [`page/`](page/) | 活动页的源文件；`page/maker/` 是人生卡片生成器 |
| [`site/`](site/) | [产品页](https://card.agentnetwork.org.cn/)与等候名单 |
| [`studio/`](studio/) | 影片、图片与音乐的制作工具；[`TOOLS.md`](studio/TOOLS.md) 记录选型时比较过的工具 |

文件格式与编号规则见 [`SCHEMA.md`](SCHEMA.md)。

### 发布一条内容

1. **找到条目。** 活动页的“排期”按日期列出要发布的内容，数据与 [`plan/calendar.json`](plan/calendar.json) 相同。每条写明平台、文案编号与素材编号。
2. **取文案。** 编号 `zh-xiaohongshu-01` 对应 `copy/zh/` 中以 `xiaohongshu-01` 开头的文件。先读 `note` 一栏，其中写明发布者要做的事；标题、正文与标签按原样使用。
3. **取素材。** `assets` 的第一个编号是封面。影片在 Release 中，文件名即编号：`save-60-zh-9x16.mp4` 依次为片名、秒数、语言、比例。原尺寸图片按系列与语言打包，例如 `pictures-key-zh.zip`；单张图片可以在活动页打开后下载。
4. **传字幕。** 平台支持字幕文件时，从 [`media/subtitles/`](media/subtitles/) 取片名、秒数、语言都相同的 `.srt`。文件名带比例时，`16x9` 用于横屏 16:9，`9x16` 用于其余比例；只有一份时即用该份。
5. **做声明。** 画面上的“AI 生成”字样不得裁切或遮挡；发布时另须勾选平台自己的 AI 内容声明。两者缺一不可，各平台的入口见活动页的“规则”。
6. **留说明。** 正文末尾关于渲染、人工智能生成与商标的句子，随正文一并发布。
7. **付费投放另有范围。** 只用 `paid: true` 的文案，素材只取其中 `assets` 列出的。同一支影片或图片另有投放版时用投放版：影片在秒数后带 `ad`，例如 `keys-21ad-zh-9x16`；图片在名称后带 `-ad`，例如 `prod-key-ad-zh-1x1`。以 `ad-` 开头的编号只表示情景短片，不表示可以投放：十二支中只有四支可以，国内为 `ad-daole` 与 `ad-diantou`，海外为 `ad-getthere` 与 `ad-permission`。规则与理由见计划书[第 10.3 节](plan/plan.zh.md#103-付费素材只有一条规则)，不得投放的素材见 [`plan/unpaid.json`](plan/unpaid.json)。

改动过的文字先对照 `facts.md`，再运行 `python3 copy/build.py`。程序检查字数、说明、素材编号与禁用词；有错误时不写出结果。

### 修改与重做

工具在没有显示器的 Linux 机器（x86-64）上运行，不需要管理员权限。命令均在本文件夹（`launch/`）中输入。完整环境约需 2.2 GB：

```bash
bash studio/bootstrap.sh ~/launch-studio     # 检查并安装缺少的部分，写出 studio/env.sh
source studio/env.sh
```

只修改文案、排期或活动页时，安装 Python 部分即可，约 310 MB：`bash studio/bootstrap.sh ~/launch-studio --only=python`。

| 修改对象 | 位置 | 随后运行 |
|---|---|---|
| 一条文案 | `copy/zh/`、`copy/en/` | `python3 copy/build.py` |
| 排期、计划附录 | `plan/make.py` 中的条目，不改 JSON | `python3 plan/make.py && python3 plan/check.py` |
| 一张海报 | `posters/<系列>/` | `node posters/render.mjs posters/manual "$LAUNCH_OUT/posters/manual" manual-01` |
| 一支影片 | `studio/films/make*.py` 中的文字与时间 | 见 `studio/README.md` 的“Commands” |
| 音乐 | `studio/audio/score.py` | `python3 studio/audio/score.py save60 "$LAUNCH_ROOT/music"` |
| 音效 | `studio/audio/sounds.py` | `python3 studio/audio/sounds.py media/sounds --takes="$LAUNCH_ROOT/audio" --page=site` |
| 活动页 | `page/content/`、`page/templates/`、`page/styles/` | `python3 page/build.py <输出文件夹>`，见 [`page/README.md`](page/README.md) |

模型生成的原始素材（场景图、视频片段、人声）体积很大，不在仓库中；仓库保存全部[提示词](studio/ai/prompts/)与版面。仅凭仓库可以重做说明书、人生卡片的图片、产品海报、产品影片和全部音乐；有人物的影片与海报需要先重新生成素材，结果相近，但不会相同。

### 影片母版与原尺寸图片

- 影片：H.264，每秒 24 帧，BT.709，响度 −14 LUFS；比例为 16:9、9:16、3:4、4:5、1:1。短片九支，情景短片十二支，均有中文版与英文版；每支的长度与比例列在 Release 的说明中。
- 图片：两倍像素，例如 3:4 为 2160 × 2880。每个系列分 JPG 与 PNG 两种压缩包，内附说明文件。
- 媒体资料：`press-kit-zh.zip` 与 `press-kit-en.zip`，供编辑使用，内含不带标题文字的图片、逐张图注与规格表。
- 核对：[`media/manifest.json`](media/manifest.json) 记录每支影片的 SHA-256，下载后可用 `sha256sum` 对照。

### 授权

影片、海报、图片、音乐与文字以 CC BY-SA 4.0 发布，署名“ANet Card / ANetResearch”；程序以 Apache-2.0 发布；标志、字标与 ANet 笑脸图形不在授权范围内。字体、采样与材质的来源见 [`LICENSES.md`](LICENSES.md)。事实错误请在 [Issues](https://github.com/ANetResearch/ANetCardPCB/issues) 中指出。

<sub>产品图为三维渲染，外观与规格以实物为准。人物与场景由人工智能生成。</sub>

## English

> You can’t reload a life. You can save it.

ANet Card is a diary you talk to, about the size of a cassette. Press A, and a voice is written to a microSD card you can take out; the files are yours. When an agent
asks for permission, you read, choose and confirm on the card. The product and its waiting list are at [card.agentnetwork.org.cn](https://card.agentnetwork.org.cn/en/).

This folder holds everything its launch uses: facts and creative direction, plan, copy, films, posters, pages, and the tools that make them. The Chinese and the English
version were each written on their own, not translated.

### Where to start

| Task | Place |
|---|---|
| Read about the product, join the waiting list | [Product page](https://card.agentnetwork.org.cn/en/) |
| See the films, posters and booklet | [Campaign page](https://anetresearch.github.io/ANetCardPCB/launch/en/) |
| Post a piece | [Seven steps](#posting-a-piece) below |
| Download film masters, full-size pictures and the press kit | [Release `launch-2026-12`](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12) |
| Check whether something may be said | [`brief/facts.md`](brief/facts.md), in Chinese; the main rules are given in English on the campaign page under “Rules” |
| Read the plan | [`plan/plan.en.md`](plan/plan.en.md) |
| Change or rebuild something | [Below](#changing-and-rebuilding), and [`studio/README.md`](studio/README.md) |

### How a picture is made

People, rooms and light may come from a model; the product is rendered from its design data. The twelve scene films are the exception: the card in their scenes was drawn by the
video model together with the people, and the card in the closing shot is a rendering again.

<p>
<img src="page/pictures/make-1.webp" width="32%" alt="A gray layout: ellipsoids stand in for a head and hands; on the table are models of the card, a cassette and a recorder.">
<img src="page/pictures/make-2.webp" width="32%" alt="The same camera in a kitchen: an old man talks with lowered eyes; where the card belongs there is a blank outline.">
<img src="page/pictures/make-3-en.webp" width="32%" alt="The finished picture: the old man talks to the card on the table, which is recording, beside a cassette from 1988.">
</p>

<sub>1. Layout: the card is rendered from the design data at its true size; gray shapes stand in for people and things. 2. Scene: an image model turns the layout into a real room; the blank marks the place of the card. 3. Finished picture: the exact card returns to its place, and display, lights and keys follow the time of the film.</sub>

### Folders

| Folder | Content |
|---|---|
| [`brief/`](brief/) | `facts.md`: what may be said and what may not; it binds every text. `direction.md`: idea, storyboards, look |
| [`plan/`](plan/) | The plan in both languages, calendar, budget framework and link rules, written by `make.py` and checked by `check.py`; `unpaid.json` lists the material that is not used in ads |
| [`copy/`](copy/) | Texts for every platform, one file each; `channels.json` holds the lengths and ratios of the platforms, `build.py` checks the texts |
| [`media/`](media/) | `manifest.json`, the list of all finished files; subtitles; layer pictures of board R30 (`board/`); the [sounds](media/sounds/README.md) of keys, card and games (`sounds/`); the scripts that bring films, pictures and press kit to the page and the release |
| [`posters/`](posters/) | Layouts of six series: key visual, scenes of a life, life cards, instruction booklet, product, international |
| [`page/`](page/) | Source of the campaign page; `page/maker/` is the maker for life cards |
| [`site/`](site/) | The [product page](https://card.agentnetwork.org.cn/en/) and its waiting list |
| [`studio/`](studio/) | Tools for films, pictures and music; [`TOOLS.md`](studio/TOOLS.md) records the tools that were compared |

File formats and the rules for ids are described in [`SCHEMA.md`](SCHEMA.md).

### Posting a piece

1. **Find the entry.** “Calendar” on the campaign page lists what goes out on which day; the same data is in [`plan/calendar.json`](plan/calendar.json). Every entry names the platform, the text and the media by their ids.
2. **Take the text.** The id `en-instagram-01` is the file in `copy/en/` that begins with `instagram-01`. Read the field `note` first: it says what the person who posts has to do. Title, body and tags are used as written.
3. **Take the media.** The first id in `assets` is the cover. Films are in the release, named by their id: `save-60-en-9x16.mp4` gives film, seconds, language and ratio. Full-size pictures are packed by series and language, for example `pictures-key-en.zip`; a single picture can also be downloaded from the campaign page.
4. **Add subtitles.** Where a platform takes a subtitle file, use the `.srt` with the same film, seconds and language from [`media/subtitles/`](media/subtitles/). If its name carries a ratio, `16x9` belongs to the 16:9 film and `9x16` to all other ratios; if there is only one, use that one.
5. **Declare.** The words “AI-generated” in the picture are never cropped or covered, and the platform’s own declaration of AI-generated content is made as well. Both are needed; “Rules” on the campaign page says where each platform keeps it.
6. **Keep the notices.** The sentences at the end of the text about renderings, generated content and trademarks are posted with it.
7. **Paid placements have limits of their own.** Use only texts with `paid: true`, and only the media listed in their `assets`. Where a paid version exists, use it: films carry `ad` after the seconds, for example `keys-21ad-en-9x16`; pictures carry `-ad` after the name, for example `prod-key-ad-en-4x5`. An id that begins with `ad-` only means a scene film. Four of the twelve are cleared for ads: `ad-daole` and `ad-diantou` in China, `ad-getthere` and `ad-permission` abroad. The rule and its reasons are in [section 10.3 of the plan](plan/plan.en.md#103-one-rule-for-paid-material); [`plan/unpaid.json`](plan/unpaid.json) lists what is excluded.

Compare a changed text with `facts.md` first, then run `python3 copy/build.py`. It checks lengths, notices, ids and words that may not be used; if it finds an error, nothing is written.

### Changing and rebuilding

The tools run on a Linux machine (x86-64) without a display and without root rights. All commands are entered in this folder, `launch/`. The complete environment takes about 2.2 GB:

```bash
bash studio/bootstrap.sh ~/launch-studio     # installs what is missing, writes studio/env.sh
source studio/env.sh
```

For texts, calendar and campaign page the Python part is sufficient, about 310 MB: `bash studio/bootstrap.sh ~/launch-studio --only=python`.

| What | Where | Then run |
|---|---|---|
| A text | `copy/zh/`, `copy/en/` | `python3 copy/build.py` |
| Calendar, appendices of the plan | The rows in `plan/make.py`, not the JSON files | `python3 plan/make.py && python3 plan/check.py` |
| A poster | `posters/<series>/` | `node posters/render.mjs posters/manual "$LAUNCH_OUT/posters/manual" manual-01` |
| A film | Words and times in `studio/films/make*.py` | “Commands” in `studio/README.md` |
| Music | `studio/audio/score.py` | `python3 studio/audio/score.py save60 "$LAUNCH_ROOT/music"` |
| Sounds | `studio/audio/sounds.py` | `python3 studio/audio/sounds.py media/sounds --takes="$LAUNCH_ROOT/audio" --page=site` |
| The campaign page | `page/content/`, `page/templates/`, `page/styles/` | `python3 page/build.py <output folder>`, see [`page/README.md`](page/README.md) |

The material that came from models (scenes, clips, voices) is large and is not in this repository; all [prompts](studio/ai/prompts/) and layouts are. From the repository
alone one can rebuild the booklet, the pictures of the life cards, the product posters, the product films and all of the music. Films and posters with people need their scenes
generated anew; the result will be close, not the same.

### Film masters and full-size pictures

- Films: H.264, 24 frames per second, BT.709, −14 LUFS, in the ratios 16:9, 9:16, 3:4, 4:5 and 1:1. Nine films and twelve scene films, each with a Chinese and an English version; the text of the release lists the lengths and ratios of every film.
- Pictures: double size, for example 2160 × 2880 for 3:4. Every series comes as one archive with JPG and one with PNG files, with a notice inside.
- Press kit: `press-kit-zh.zip` and `press-kit-en.zip`, for editors, with pictures that carry no headline, a caption for each of them and the specifications.
- Verification: [`media/manifest.json`](media/manifest.json) records the SHA-256 of every film; compare it with `sha256sum`.

### License

Films, posters, pictures, music and texts are published under CC BY-SA 4.0, credit “ANet Card / ANetResearch”; programs under Apache-2.0. Logo, wordmark and the smiley mark
of ANet are not licensed. Sources of fonts, samples and surfaces: [`LICENSES.md`](LICENSES.md). Factual errors can be reported under [Issues](https://github.com/ANetResearch/ANetCardPCB/issues).

<sub>Product shown as a 3D rendering; appearance and specifications may change. People and scenes were generated with AI.</sub>
