Launch studio
=============

.. note::

   本篇以英文写成。中文的文件夹索引、发布步骤与授权说明见
   `launch/README.md <https://github.com/ANetResearch/ANetCardPCB/blob/main/launch/README.md#中文>`__。

The folder ``launch/`` of this repository holds the launch campaign of ANet Card: the facts that may be stated, the
plan, the copy in Chinese and English, films, posters, the campaign page, and the studio that renders them. This topic
describes how the studio works, how the product stays exact in every picture, and how a film is checked before it is
published. All tools run from the command line on a Linux machine without a display and without a graphics card.

- Campaign page: https://anetresearch.github.io/ANetCardPCB/launch/en/
- Page about the card for readers overseas: https://anetresearch.github.io/ANetCardPCB/card/
- Film masters and pictures in full size: `release launch-2026-12
  <https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12>`_
- Index of the folder, with the steps for posting a piece: `launch/README.md
  <https://github.com/ANetResearch/ANetCardPCB/blob/main/launch/README.md#english>`__

Structure
---------

``brief/``
   ``facts.md`` states what may be said and is binding for every text and picture. ``direction.md`` holds the idea,
   the storyboards and the look.

``plan/``
   The plan in both languages, calendar, budget framework and link rules. ``make.py`` writes them, ``check.py``
   compares them with films, posters, copy and facts. ``unpaid.json`` lists the films and pictures that are not used
   in paid placements.

``copy/``
   One file for each text and platform. ``build.py`` checks lengths, notices, asset ids and words that may not be
   used.

``media/``
   ``manifest.json``, the list of all finished files; the subtitles; layer pictures of board R30 in ``board/``; and
   the tools that fill the page, the release and the press kit.

``posters/``
   Layouts of six series as HTML and CSS, and ``render.mjs``, which turns them into pictures.

``page/``
   Source of the campaign page. ``page/maker/`` is the maker for life cards, which works in the browser of the
   visitor.

``site/``
   The page about the card for readers overseas in English, French and Spanish, built separately with ``build.mjs``, and
   the service that keeps its waiting list. ``site/server/README.md`` describes both ways to run the service.

``studio/``
   Tools for pictures, films and music. ``README.md`` describes them, ``TOOLS.md`` records the evaluation of the
   frameworks that were considered.

``SCHEMA.md``
   File formats and the rules for ids. A film is ``<film>-<cut>-<language>-<ratio>``, a picture
   ``<series>-<name>-<language>-<ratio>``.

``LICENSES.md``
   Licences of the campaign and of all third-party material in it.

Principle
---------

People, rooms and light may come from an image or video model. The product does not. Wherever the front of the card is
visible, it is rendered from the design data of this repository and laid over the picture:

- **Case and keys.** Meshes and prints of :doc:`the enclosure <enclosure>` in ``enclosure/E4/web``.
  ``studio/blender/product.py`` reads the meshes, ``studio/art/make_art.py`` turns the prints into textures.
- **Board.** The films show the three-dimensional model of revision R29, the pictures of the bare board show revision R30.
  Both models come from :doc:`the project site <site>`.
  ``studio/blender/export_board.mjs`` writes it as GLB.
- **Display.** Pages of firmware 0.6.2, drawn again at 320 × 172 pixels in ``studio/ui/screens.js`` and rendered by
  ``studio/ui/render.mjs``.

Nothing of the product is modelled by hand. After a change of the design the same commands show the new state.

One group of films is an exception and says so in its texts: in the scene films the small card inside the scene was
drawn by the video model, and the exact card appears in the closing shot.

How the product stays exact
---------------------------

An image model alone draws the card too large and with invented keys. A scene is therefore built around a render:

1. **Layout.** ``blender/shot.py --mode ref`` renders the exact card with a chosen camera, together with stand-ins of
   life size, such as an audio cassette, a table and the outline of a recorder.
2. **Scene.** The image model receives this render and paints the place around it. The prompt keeps camera, positions
   and sizes, and names every stand-in.
3. **Fit.** ``film/align.py`` measures the offset between the render and the painted card at the keys, the corners of
   the display and the outline, and fits an affine transform. If the model has moved the device, ``film/pose.py``
   solves the camera from the picture, and the card is rendered again with that camera.
4. **Layers.** ``blender/shot.py --mode layers`` renders the card in scene-linear light: the case without lights, the
   light of the LEDs, the light of the display, the shadow, and every pressed key.
5. **Movement.** The video model animates the scene with a locked camera and an immobile device.
6. **Card.** ``film/cardshot.py`` adds the layers to the scene. Light is additive, so display pages, lights and key
   travel can be timed without a new render. The view transform is AgX, the same as in Blender. Hands in front of the
   card remain in front.

|layout| |scene| |finished|

*Layout, scene and finished picture of one shot of the main film. The blank outline in the second picture marks the
place of the card. The second and the third picture contain AI-generated content; the person is fictional.*

.. |layout| image:: ../../launch/page/pictures/make-1.webp
   :width: 32%
   :alt: Layout render: grey shapes stand in for a head and hands; on the table are the card, a cassette and a recorder

.. |scene| image:: ../../launch/page/pictures/make-2.webp
   :width: 32%
   :alt: The same camera in a kitchen: an old man talks with lowered eyes; a blank outline marks the place of the card

.. |finished| image:: ../../launch/page/pictures/make-3-en.webp
   :width: 32%
   :alt: The finished picture: the old man talks to the card on the table, beside a cassette from 1988

A card that is held in a hand needs one step more: the exact card is laid over the generated picture, and the montage
returns to the image model with the request to repair only the contact between fingers and case. Afterwards the exact
card is laid over it again.

Environment
-----------

``studio/bootstrap.sh`` prepares a machine. It examines every part first, installs what is missing into a folder of
the user's choice, compares downloads with check sums, and writes the variables of all tools to ``studio/env.sh``.
Root rights are not needed::

   bash launch/studio/bootstrap.sh ~/launch-studio
   source launch/studio/env.sh
   bash launch/studio/bootstrap.sh --check

The last command reports the state and changes nothing. The script can be run again at any time and keeps the folders
that were named before. About 2.2 GB are needed, of which Blender takes 1.2 GB. Python 3.12, Node.js 22.19 and
ffmpeg 6 or later versions are expected on the machine; the script names them if they are missing. For work on texts,
calendar and campaign page the option ``--only=python`` is sufficient: it installs about 310 MB and expects only
Python.

The variables that matter most:

``LAUNCH_ROOT``
   Generated material: scenes, clips, voices, layers.

``LAUNCH_OUT``
   Finished films and pictures.

``LAUNCH_ASSETS``
   The product as meshes, textures and display pages, written by the part ``product`` of the script.

``LAUNCH_NODE``, ``LAUNCH_FONTS``, ``LAUNCH_GSAP``, ``LAUNCH_PIXEL_FONT``
   Packages and fonts for the type layer and the posters.

``HYPERFRAMES_BROWSER_PATH``, ``CHROME``
   The headless browser. One pinned build is used everywhere, so that type looks the same in films and posters.

``VSCO_DIR``, ``SCORE_CACHE``
   Recorded notes for the music, and a folder for intermediate sound files.

The script also places ``studio/film/bin`` first in ``PATH``. The program ``hyperframes`` in that folder takes the
place of the original for the type layer of the films. It captures only the pictures that differ from an earlier one,
and passes every other command on.

After the installation only two groups of tools use the network: the clients of the model services in ``studio/ai/``,
which read their keys from ``~/.config/anet/``, and the tools in ``media/`` that write to the GitHub release.
``studio/TOOLS.md`` describes both, and how the telemetry of the installed programs is switched off.

Rendering
---------

The commands are entered in ``launch/studio``.

A still
~~~~~~~

One picture of the card, described on the command line::

   blender -b --factory-startup --python-exit-code 1 -P blender/still.py -- \
       --assets "$LAUNCH_ASSETS" --out "$LAUNCH_OUT/card.png" \
       --set table-day --pose stand --yaw -14 --az 6 --el 9 --lens 60 --fill .5 \
       --screen "$LAUNCH_ASSETS/ui/rec-en.png" --ratio 16x9 --size 720 --spp 24

``--fill`` is the share of the width taken by the card, ``--spp`` the number of samples per pixel; finished stills use
96 to 256. ``--python-exit-code 1`` stands before ``-P``; without it Blender reports success even if the script has
failed. Pictures that are needed again are described as data instead: ``blender/shots.json`` for scenes,
``blender/product_stills.json`` for the product series, ``blender/cgfilms.py`` for the product films.

A film
~~~~~~

A film is one JSON file in ``films/`` with its picture track, sounds, type and grading for every cut, both languages
and all ratios::

   python3 film/film.py films/save.json 60 en 16x9 "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --still=3,30,51
   python3 film/film.py films/save.json 60 en 16x9 "$LAUNCH_OUT" --root="$LAUNCH_ROOT"

The first command writes single moments and takes a fraction of the time; it is run before every full render. 16:9 and
9:16 are composed separately, 3:4, 4:5 and 1:1 are cut from the nearer of the two around a focus point, and the type
is laid out again for every ratio. Dissolves are computed in linear light, grain has a fixed seed, and the sound is
mixed to −14 LUFS with a true peak of at most −1 dB.

The JSON files are written by ``films/make.py`` and its companions, which hold words, times and shots. A change is
made there and not in the JSON file.

A poster
~~~~~~~~

A poster is an HTML page that receives language and ratio::

   node ../posters/render.mjs ../posters/manual "$LAUNCH_OUT/posters/manual" manual-01

Without the last argument the whole series is rendered. The result is a PNG and a JPEG at double size, and one line in
``index.json``. The command fails if a file is missing or if text leaves its box.

These files carry no record of generated content. The tools in ``media/`` write it when they prepare the campaign page
and the archives of the release; only files from there are published.

Checks
------

The type of all exports is examined without rendering a film::

   python3 film/typecheck.py films/exports.json "$LAUNCH_OUT/typecheck"

The tool opens every type layer in the browser and measures the characters. It reports lines that break by themselves,
text that leaves the picture, elements that touch, and the space above the small print. A clean run ends with
``0 leave the picture, 0 touch``.

The exports themselves are made and checked by a queue::

   python3 film/export.py films/exports.json "$LAUNCH_OUT" --root="$LAUNCH_ROOT" --jobs=2

``films/exports.json`` lists the cuts, languages and ratios of every film. An export receives a key from the entries
of the edit list it uses, from size and time of its sources, and from the code of ``film.py`` and ``type.py``. It is
made again only if this key changes; ``--dry`` lists what would be made. Every file is measured after rendering:

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Property
     - Condition
   * - Size
     - Exactly the size of the ratio, for example 1080 × 1920
   * - Length
     - Exactly 24 pictures for every second of the cut
   * - Colour
     - ``yuv420p``, limited range, BT.709 for matrix, transfer and primaries, written as tags
   * - Sound
     - 48 kHz, two channels
   * - Sources
     - A clip that is shorter than its shot is named in the result

A file that fails keeps no key and is made again in the next run. Results are collected in
``$LAUNCH_OUT/export.jsonl``.

These checks do not replace a person. Before a film is released, it is watched once in full, with sound, in every
language, and the vertical version is watched on a phone.

From the finished file to page and release
------------------------------------------

Six tools in ``media/`` bring finished films and pictures to the reader.

``subtitles.py``
   Writes the subtitle files from the edit lists, one for each film, cut and language. If the picture of 16:9 and the
   picture of 9:16 have different times, there are two files; the one of 9:16 also serves the other ratios.

``publish.py``
   Moves finished films to the GitHub release one by one. Only a film with a current key is taken. The local file is
   deleted after GitHub has reported the same SHA-256; ``masters.json`` keeps a line for it, so that the queue does
   not make it again.

``pack.py``
   Packs the pictures by series and language, JPEG and PNG separately, adds a notice, and puts the archives into the
   release. Equal pictures give equal archives.

``press.py``
   Writes the press kit in both languages: pictures without a headline, a caption for each of them, the fact sheet and
   the notices.

``index.py``
   Makes the files of the page: films in 16:9 and 9:16 at 1280 and 720 pixels, covers, pictures of at most 1920 pixels,
   thumbnails, music as MP3. The other ratios are offered as masters only. The tool writes ``manifest.json`` with the
   SHA-256 of every master; the page and the check of the copy read this file.

``release.py``
   Writes the description of the release from the manifest. With ``--publish`` the draft becomes the public release.

The release is created once, as a draft, before the first upload. In the commands ``<page>`` is the folder in which the
campaign page is built, and ``<kit>`` a folder for the press kit; both are outside the repository::

   gh release create launch-2026-12 --draft --title "ANet Card launch material" --notes ""

   python3 ../media/subtitles.py films ../media/subtitles
   python3 ../media/publish.py "$LAUNCH_OUT" <page> --root="$LAUNCH_ROOT" --tag=launch-2026-12
   python3 ../media/pack.py "$LAUNCH_OUT" --tag=launch-2026-12 --kinds=jpg,png
   python3 ../media/press.py "$LAUNCH_OUT" "$LAUNCH_ROOT" <kit> --tag=launch-2026-12
   python3 ../media/index.py "$LAUNCH_OUT" <page> \
       --release=https://github.com/ANetResearch/ANetCardPCB/releases/download/launch-2026-12
   python3 ../media/release.py --tag=launch-2026-12

   python3 ../media/release.py --tag=launch-2026-12 --publish

``publish.py``, ``pack.py``, ``press.py`` and ``release.py`` read an access token from the file named in
``GITHUB_TOKEN_FILE``. The page itself is built with ``page/build.py`` and examined with ``page/check.mjs``, see
``page/README.md``.

Labels and records
------------------

- Films with generated pictures or voices show “AI 生成” or “AI-generated” from the first picture on, for at least two
  seconds. The characters measure at least 5 % of the shorter side, as GB 45438-2025 requires.
- The same standard asks for a record inside the file. Films with generated parts carry it from the moment they are
  rendered, under the key ``AIGC``. Pictures with generated parts receive it, together with the IPTC digital source
  type, when they are prepared for the campaign page, the release and the press kit.
- Product films contain no generated picture and no voice. Their edit lists say ``"ai": false``, and they carry
  neither label nor record.
- The notices about renderings, trademarks and authorisation are given in ``brief/facts.md``. ``copy/build.py``
  rejects a text that lacks a notice its pictures need.
- Paid placements use only the films and pictures that their text names. ``plan/unpaid.json`` lists what is excluded.
- The declaration of a platform is made by the person who publishes. No tool makes it.

Limits
------

- Generated scenes, clips and voices are not part of the repository. The prompts are, in ``studio/ai/prompts/``. Films
  and posters with people can be cut and set again only where this material exists; generating it anew gives similar,
  not identical pictures. Product films, product posters, booklet, the pictures of the life cards and music need none
  of it.
- Display pages, textures, the model of the board and music were made again from a fresh installation on the same
  machine and were identical byte by byte. Renders of Blender, and results of other machines, may differ slightly.
- The fourth generation of the card has not been built, so no photograph of it exists. Its pictures are renderings.
