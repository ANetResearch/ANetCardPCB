# Tidings: colours

Version 1.0, 2026-12-27. © 2026 ANet Research. Source: https://anetresearch.github.io/ANetCardPCB/games/tidings/brand/

Contrast ratios follow WCAG 2.2. Level AA asks for 4.5 : 1 for text and 3 : 1 for large text and symbols.

## Brand colours

| Name | HEX | RGB | HSL | OKLCH | Against white | Use |
|---|---|---|---|---|---|---|
| Deep Pacific | `#032A3F` | 3 42 63 | 201 91% 13% | 27.1% 0.057 238 | 14.93 | Ground of the wordmark, the mark and the panels; letters on a light ground. |
| Pacific blue | `#004DE1` | 0 77 225 | 219 100% 44% | 49.0% 0.233 262 | 6.67 | The lit end of the deep Pacific gradient. Not used for text on deep Pacific. |
| Sea teal | `#26617A` | 38 97 122 | 198 53% 31% | 46.5% 0.073 229 | 6.83 | Second ground, water in drawings, edges of panels. |
| Foam | `#EAF4F6` | 234 244 246 | 190 40% 94% | 96.0% 0.011 211 | 1.12 | Light ground; text on deep Pacific. |
| Orange | `#FF6B12` | 255 107 18 | 23 100% 54% | 70.3% 0.199 44 | 2.85 | The two dots of the name and the place of the action. Nothing else. |

Gradient, deep Pacific: `linear-gradient(90deg, #032A3F, #004DE1)`. Orange stands at the dark end only.

Panels in the game: `rgba(3, 32, 50, 0.74)`, text `#EEF6F8`; the contrast stays at 6.6 : 1 or more even over white foam.

## Pairs

| Text or symbol | Ground | Ratio | Permitted for |
|---|---|---|---|
| Foam `#EAF4F6` | Deep Pacific `#032A3F` | 13.34 | Text of any size |
| Foam `#EAF4F6` | Sea teal `#26617A` | 6.11 | Text of any size |
| Foam `#EAF4F6` | Pacific blue `#004DE1` | 5.96 | Text of any size |
| Deep Pacific `#032A3F` | Foam `#EAF4F6` | 13.34 | Text of any size |
| Orange `#FF6B12` | Deep Pacific `#032A3F` | 5.23 | Text of any size |
| Deep Pacific `#032A3F` | Orange `#FF6B12` | 5.23 | Text of any size |
| Orange for text `#B04300` | Paper `#EDF4F5` | 5.17 | Text of any size |
| Orange `#FF6B12` | Foam `#EAF4F6` | 2.55 | Decoration only; carries no meaning |
| Orange `#FF6B12` | Sea teal `#26617A` | 2.40 | Decoration only; carries no meaning |
| Orange `#FF6B12` | Pacific blue `#004DE1` | 2.34 | Decoration only; carries no meaning |

## Sets for pages, light and dark

Ratios are measured against the paper of the same set.

| Role | Variable | Light | Ratio | Dark | Ratio | Use |
|---|---|---|---|---|---|---|
| Paper | `--paper` | `#EDF4F5` | – | `#03202F` | – | Page ground |
| Surface | `--surface` | `#F8FBFB` | 1.07 | `#082838` | 1.10 | Raised areas |
| Second paper | `--paper-2` | `#DFEAED` | 1.10 | `#0A2C3D` | 1.15 | Picture grounds, code |
| Ink | `--ink` | `#062C40` | 13.08 | `#EAF4F6` | 15.00 | Text, headings, main lines |
| Second ink | `--ink-2` | `#4A6775` | 5.41 | `#9AB5BF` | 7.78 | Notes, labels |
| Orange | `--mark` | `#FF6B12` | 2.56 | `#FF7A2A` | 6.45 | The dot; on light grounds never text |
| Orange for text | `--mark-ink` | `#B04300` | 5.17 | `#FF9A5C` | 8.01 | Links under the pointer, focus, orange words |
| Line | `--rule` | `#CBDADE` | 1.29 | `#15394A` | 1.37 | Dividing lines |
| Strong line | `--rule-strong` | `#9DB6BE` | 1.91 | `#2F5567` | 2.09 | Table heads, frames |

## Rule

One orange per picture, at the place of the action. The two dots of the wordmark do not count. Orange text on a light ground uses `#B04300`.

Values for printing have not been set. Convert from RGB with the profile of the printing house and approve a proof.
