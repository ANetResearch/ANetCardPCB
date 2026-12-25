# Layer pictures of the main board, revision R30

Drawn from the design file `YaKa-v4.0-R30.epro2` by `tools/eda/layers.py`: poured copper with its real outline, tracks at
their real width, pads, vias and holes. Nothing is generated or retouched. The board has not been built yet.

| File | Layer |
|---|---|
| `yaka-r30-1-top.png` | Top copper: signals |
| `yaka-r30-2-gnd.png` | Inner layer 1: ground |
| `yaka-r30-3-power.png` | Inner layer 2: power |
| `yaka-r30-4-bottom.png` | Bottom copper: signals, seen from the front through the board |
| `yaka-r30-5-silk-top.png` | Silkscreen of the front |
| `yaka-r30-6-silk-bottom.png` | Silkscreen of the back, seen from the back |

They are made for the review request (`en-reddit-02`), which asks for one picture per copper layer, and for the thread about the
board (`en-x-03`). The schematic as a PDF comes from the editor: File, Export, PDF. Licence: CC BY-SA 4.0, like the board.

    python3 tools/eda/layers.py drafts/R30/YaKa-v4.0-R30.epro2 <folder> --name yaka-r30
