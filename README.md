# Why the periodic table has its shape (tableau-periodique)

**State: v0.2.0, published** at https://passcool17.github.io/tableau-periodique/ (commit 8289070, Pages build 47963005245). Portal card added (portal 1.4.6, commit ce26a52). Pascal, Dec 7, 2026, 19:46: « Corrige d'abord les points faibles, publie après ». English only; French waits. Self-review grade before push: **B**.
Go: Pascal, Dec 7, 2026, 11:28 + 11:31 (Toronto), relayed by Chef de cabinet. Audience: a 14-year-old.
English first; French comes later from the same keys (`js/i18n/fr.js`).

## Run locally
```
cd /workspace/apps/tableau-periodique
npm run serve            # python3 -m http.server 38631 -> http://localhost:38631/
npm install              # once, for the tests (playwright-core, uses /usr/bin/google-chrome)
npm test                 # orbital mesh check + e2e at 412x915, 915x412, 1440x900 -> shots/
python3 tools/build_nist.py   # regenerate js/data/nist.js from the NIST export
```

## Features
- **Home**: live table that lights up in filling order, coloured by block; 5 short steps + extras.
- **Step 1, orbitals in 3D**: real hydrogen-like orbital shapes (1s, 2p ×3, 3d ×5, 4f ×7), touch-rotatable, raw WebGL (no library, 2 draw calls).
  Surface = |ψ| level that holds ~90% of the probability, computed on a 41³ grid with marching tetrahedra. Orange = + phase, blue = − phase.
- **Step 2, two per orbital**: boxes for s/p/d/f fill with ↑/↓ (Hund), 1/3/5/7 orbitals × 2 = 2/6/10/14.
- **Step 3, filling player**: element 1 to 118, play/pause, prev/next, slider, tap a cell. Table lights up, orbital-box ladder in aufbau (Madelung) order, configuration by the rule,
  and the **measured NIST configuration when it differs** (20 exceptions up to Lr: Cr, Cu, Nb, Mo, Ru, Rh, Pd, Ag, La, Ce, Gd, Pt, Au, Ac, Th, Pa, U, Np, Cm, Lr). 104 to 118: "not measured yet".
- **Step 4, blocks**: tap s/p/d/f, the block lights up, formula "orbitals × 2 = columns"; row lengths 2, 8, 8, 18, 18, 32, 32 computed from the order.
- **Step 5, long form**: toggle 18 ↔ 32 columns; group 3 note (Lu/Lr per the filling order; IUPAC 2021 provisional report, no final ruling).
- **Spiral and wave views** (optional): one turn / one wave per row, noble gases line up. Clearly labelled "Alternative representation, not mainstream science";
  Walter Russell's 1926 wave is named as not accepted science.
- **Sources** table (title, organisation, year, link, "used in"); every paragraph has [n] links to it.
- PWA: manifest, icons 192/512/maskable/apple, versioned service worker (`VERSION` in `sw.js` and `js/app.js`), offline after first visit.

## Files
| Path | Role |
|---|---|
| `index.html`, `css/app.css` | Shell, styles (dark, block colour tokens, portrait / landscape / desktop layouts) |
| `js/i18n/en.js` | **All user-facing text** + element names. FR later: copy keys to `fr.js` |
| `js/app.js` | Router (`#/`, `#/step/1..5`, `#/spiral`, `#/sources[/id]`), screens |
| `js/aufbau.js` | Madelung order, ideal configs, positions (18 and 32 columns), Hund boxes |
| `js/orbital.js`, `js/viewer.js` | Orbital isosurfaces, WebGL viewer |
| `js/table.js`, `js/spiral.js`, `js/ui.js` | Table grid, alternative views, DOM helpers |
| `js/data/nist.js` | GENERATED from `tools/nist-asd-ground-H-Lr.csv` (NIST ASD, retrieved 2026-12-07) |
| `js/data/sources.js`, `js/data/elements.js` | Sources, symbols |
| `tests/orbital-math.mjs`, `tests/e2e.mjs` | Checks; screenshots in `shots/` |
| `research/` | The 3 X posts' images (not committed) and the NIST CSV copy |
| `fonts/` | Bricolage Grotesque variable (SIL OFL, from Fontsource), self-hosted |

## v0.2.0 changes
- **Magnifier (touch)**: put a finger on a table (steps 3, 4, 5) and a loupe above the table shows the nearby elements at about 49 px (412 portrait) / 59 px (915 landscape); slide to choose, lift to pick. A line under the table explains it (touch screens only). Mouse and keyboard keep the cell buttons. In the 32-column scroller, a quick sideways swipe scrolls instead.
- **32-column view**: scrolls sideways with a visible fade on the right edge and a yellow hint "Swipe sideways to see all 32 columns" below the table; the hint hides when the right end is reached. The 18- and 32-column tables share one spot, so switching does not move the page.
- **Spiral centre**: each turn starts and ends on the noble-gas line; a bigger gap between turns. Smallest gap between any two discs: 48 units (was overlapping-looking at the centre).
- **Spin arrows**: drawn as SVG shapes in the orbital boxes (no more ↑ ↓ text characters).
- **4f surfaces**: every orbital mesh is cached (memory + IndexedDB, compact int16/int8 form, about 0.4 to 0.9 MB each); the seven f shapes are precomputed one by one while the browser is idle (not with Save-Data on). Cache key includes the app version.

## Next steps
- Testeur QA · jeux & apps review of the live v0.2.0; Pascal's feedback.
- French: `js/i18n/fr.js` (local Qwen may draft, Grok checks), then language switch.
- Real-phone test on the S20 FE (3D speed, touch), iPhone/Safari install.
