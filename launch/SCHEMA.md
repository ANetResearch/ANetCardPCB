# Files of the campaign

Texts and plans are written once, as files that people can read and edit; the campaign page and the lists are built from
them. This page fixes the format, so that writing, design and page can be worked on independently.

## Copy: `copy/<zh|en>/<channel>-<nn>-<name>.md`

One file per item. The head is YAML between `---` lines, then the text as it is posted (plain text or Markdown for articles).

```yaml
---
id: zh-xiaohongshu-01          # <lang>-<channel>-<nn>, unique
channel: xiaohongshu           # key from copy/channels.json
kind: note                     # note, post, thread, video, article, ad, reply, email, press, store, bio, faq
audience: 子女                  # who it is for
title: 1988 年，我唱到一半忘了    # empty if the channel has no title
assets: [save-60-zh-3x4, key-song-zh-3x4]        # ids of films and pictures, first one is the cover
tags: [人生存档, 家庭录音]       # without #
cta: 加入等候名单
link: https://card.agentnetwork.org.cn/
paid: false                    # true: version for advertising, without third-party marks
note: 发布时勾选“内容由 AI 生成”声明。    # what the person who posts has to know or do; no file names of sources
source: 字抄自 posters/cards/cards.js      # optional, for maintainers: where facts, times or quoted words come from; not shown on the page
---
正文……
```

`copy/channels.json`: `{"xiaohongshu": {"name": {"zh": "小红书", "en": "Xiaohongshu"}, "region": "cn", "title_max": 20, "body_max": 1000, "ratio": "3x4", "source": "https://…", "checked": "2026-12-24"}, …}`

`copy/build.py` checks required heads, lengths, asset ids, banned words, the stage of the product, certificates, price, links and
notices (see the last section), and writes `copy/copy.json` for the page, a list of all items with `body`, as soon as no text holds
an error. `--check` only checks; `--only zh/bilibili` prints what concerns the files with that part in their name. The head of the
script lists every rule. The field `notices` of an item names the notices that stand in its text, with the same words as `labels` in
the plan (`ai`, `ai-people`, `ai-product`, `render`, `gba`); `plan/check.py` fails when a label of an entry has no sentence in the text.

## Plan: `plan/`

* `plan.zh.md`, `plan.en.md`: the plan as a document.
* `calendar.json`: the entries that count from D, the first showing of the film Save, the only day with a date in these files:
  `{"day": 0, "date": "2027-01-18", "channel": "bilibili", "lang": "zh", "copy": "zh-bilibili-01", "assets": ["save-60-zh-16x9"], "title": "…", "brief": {"zh": "…", "en": "…"}, "goal": "…", "who": "…", "paid": false, "phase": "launch", "gate": "D", "labels": ["ai", "render"], …}`
* `gated.json`: the sequences that count from a day without a date:
  `{"anchor": "O", "day": 0, "channel": "x", "lang": "en", "copy": null, "title": "…", "brief": {"zh": "…", "en": "…"}, "condition": {"zh": "…", "en": "…"}, "labels": [], …}`
* `unpaid.json`: films and pictures that may not be used in paid placements, with the reason. Both checks read it.
* `budget.json`: `{"currency": "CNY", "tiers": [{"name": "…", "total": 0, "lines": [{"item": "…", "amount": 0, "why": "…"}]}]}`
* `utm.json`: the pages that the entries lead to, with their links. No link carries parameters.

| Field | Values |
|---|---|
| `phase` | `seed` before D, `launch` on D, `echo` to D+30, `monthly` after that |
| `gate` | `D`: the entry runs on its day. `P`: it also waits for the photographs, which `needs` may name one by one. Entries for Hacker News, Hackaday, Reddit, V2EX and creators always carry `P` |
| `anchor` | `P`: the photographs of units from production are done. `O`: orders open. `L`: the first deliveries |
| `labels` | the notices that the text of the entry has to hold: `render`, `ai`, `ai-people` (English texts), `ai-product` (scene films), `gba` (Nintendo line) |

`plan/make.py` writes the documents and all lists except `unpaid.json`. `plan/check.py` compares them with the films, the pictures and
the texts as they are in `copy/`; `--d=YYYY-MM-DD` checks the dates against another day D.

## Pictures and films: `media/manifest.json`

Written by `media/index.py` from the finished files, never by hand.

```json
{"films":   [{"id": "save-60-zh-16x9", "film": "save", "cut": "60", "lang": "zh", "ratio": "16x9", "seconds": 60, "title": "存档",
              "web": "films/save-60-zh-16x9.mp4", "cover": "films/save-60-zh-16x9.jpg", "master": "https://github.com/…/save-60-zh-16x9.mp4", "mb": 62.1, "sha256": "…"}],
 "posters": [{"id": "key-song-zh-3x4", "series": "key", "name": "key-song", "lang": "zh", "ratio": "3x4", "w": 2160, "h": 2880,
              "title": "唱到一半的歌", "alt": "…", "file": "posters/key/key-song-zh-3x4.jpg", "thumb": "posters/key/thumb/key-song-zh-3x4.jpg",
              "web_w": 1440, "web_h": 1920, "kb": 290, "archive": "pictures-key-zh.zip"}],
 "music":   [{"id": "save60", "film": "save", "title": {"zh": "存档 · 完整版", "en": "Save, in full"}, "file": "music/save60.mp3", "seconds": 60}]}
```

Paths are relative to the folder of the campaign page. `w` and `h` are the pixels of the picture in full size, `web_w` and `web_h`
those of the file on the page (at most 1920); the pictures in full size lie in the archive of the series in the GitHub release. `web` is `null` for 1x1, 3x4 and 4x5: the page shows the cover and links the
master in the GitHub release. `cut` is the length in seconds that appears in the id; the ending `ad` marks a cut for paid
placements without third-party marks. `ai` says whether a film holds generated pictures or voices (films rendered from the
design data alone do not), `paid` repeats the ending. Titles and flags come from the edit lists in `studio/films/`.

Films (id = `<film>-<cut>-<lang>-<ratio>`): `save` 60, 30, 15, 6 · `cards` 45 · `first` 22 · `slow` 25 · `night` 22 · `keys` 21 and
21ad · `inside` 30 · `colors` 12 · `pixel` 21 · scene films of 19 seconds: `ad-shengao`, `ad-manman`, `ad-guangbo`, `ad-cundang`,
`ad-daole`, `ad-songshou`, `ad-diantou` (spoken Chinese), `ad-saveit`, `ad-nanpie` (15 and 19), `ad-getthere`, `ad-letgo` (20),
`ad-permission` (spoken English). Every film exists with Chinese and with English subtitles or narration. Ratios: 16x9, 9x16, 1x1,
3x4, 4x5; which film exists in which ratio is written in `studio/films/exports.json`.

Names. Every text, page and plan uses the title of the edit list and no other name for a film (the file metadata adds “ · ANet Card”):

| Film | Chinese title | English title |
|---|---|---|
| `save` | 存档 | Save |
| `cards` | 人生卡片 | Life Cards |
| `first` | 第一次 | First Times |
| `slow` | 慢慢讲 | Take Your Time |
| `night` | 凌晨两点 | 2 a.m. |
| `keys` | 真正的按键 | A Real Button |
| `inside` | 里面 | All the Way In |
| `colors` | 九种外观 | Nine Looks |
| `pixel` | 按 A 继续 | Press A to Continue |
| `ad-shengao` | 身高线 | The Door Frame |
| `ad-songshou` | 早就松手了 | Already Let Go |
| `ad-letgo` | 早就松开啦 | I Let Go Ages Ago |
| `ad-manman` | 外婆，您慢慢讲 | Take Your Time, Grandma |
| `ad-guangbo` | 按住，说话 | Hold, Speak |
| `ad-cundang` | 姐，存档 | Save It, Sis |
| `ad-daole` | 到了，说一声 | Say When You Get There |
| `ad-saveit` | 存了吗 | Did You Save It? |
| `ad-nanpie` | 外婆的派 | Nan's Pie |
| `ad-getthere` | 到了，吱一声 | When You Get There |
| `ad-diantou` | 等我点头 | A Nod From Me |
| `ad-permission` | 许可 | Permission |

Pictures: series `key` (key visual), `life` (photographs with one line), `cards` (人生卡片 / life cards), `manual` (instruction
booklet), `product` (keys, inside, nine looks, board; ids begin with `prod-`), `world` (international pictures, English).
Poster ids are `<series>-<name>-<lang>-<ratio>`: `cards-01-zh-3x4` is a poster, `cards-45-zh-16x9` a film. Covers and account
pictures (`posters/world/covers.json`) begin with `thumb-` (4x3 for Bilibili, 16x9 for YouTube), `wx-` (WeChat articles, 235x100 and
1x1), `xhs-` (Xiaohongshu notes, 3x4), `header-`, `banner-`, `avatar-`, `og-` (link preview) or `github-` (preview of the repository); their
last part is the ratio or the size in pixels. The first entry of `assets` is always the cover.

## Language and notices

`brief/facts.md` decides what may be said, `brief/direction.md` how. The product is finished and in mass production; texts and plans
speak of it that way, and both checks reject the words of earlier stages.

**Notices.** Each stands once in an item, small, at the end; in a library of answers, once in every answer. These are the sentences:

| When | Chinese | English |
|---|---|---|
| a picture or film shows the product | 产品图为三维渲染，外观与规格以实物为准。 | Product shown as a 3D rendering. Appearance and specifications may change. |
| people and scenes were generated | 人物与场景由人工智能生成。 | People and scenes were generated with AI. |
| something without people was generated, a voice for example | 含人工智能生成内容。 | Contains AI-generated content. |
| scene films (`ad-…`), closing picture included | 剧情画面连同其中的产品由人工智能生成，外观以实物为准。 | Contains AI-generated people. The scenes, including the product in them, were generated with AI. Appearance may differ. |
| speech to text, where somebody asks | 语音成文需要联网。 | Speech to text needs a network connection. |

The trademark lines for Nintendo and Anthropic follow `brief/facts.md` and stand wherever the names do.

**Price.** No text, picture, film or plan names one, in either language; no range, no word on whether it is high or low. Who asks gets one
answer: “价格在开放购买时公布，等候名单会先收到。” / “The price will be announced when orders open. The waiting list hears it first.” The
mail that opens the orders and the order page keep a field `[price]`, filled in on that day.

**The waiting list.** The call is an invitation and says what is in it for the reader: “加入等候名单，第一时间知道最新消息。” / “Join the
waiting list and be the first to know.” What we write about stands where somebody signs up and in the welcome mail: the launch, new
features and first orders.

**Addresses.** English items lead to <https://card.agentnetwork.org.cn/en/>, Chinese items to <https://card.agentnetwork.org.cn/>; pictures
and films print `card.agentnetwork.org.cn`. The life cards, the downloads and the press kit stay on the campaign page,
<https://anetresearch.github.io/ANetCardPCB/launch/> (English half: `launch/en/`), the board and firmware files on GitHub.
