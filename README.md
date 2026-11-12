# Campus Greeting Card Maker

A browser-based greeting card editor for university occasions. Pick a template,
make it yours, check it against the print geometry, then export a print-ready PDF
or a 300 DPI image.

No backend, no account, no upload server — everything runs in the browser.

## Running it

```bash
pnpm install
pnpm dev          # http://localhost:5173
```

```bash
pnpm build        # production build into dist/
pnpm preview      # serve the build
pnpm test         # print, photo and PDF checks
```

> If `pnpm dev` complains `Cannot find package 'esbuild'`, the package manager
> skipped the platform binary: `pnpm add -D @esbuild/win32-x64@0.21.5` on Windows.

## What it does

| Feature | Status |
|---|---|
| Home page, navigation, footer | ✅ |
| Template gallery — 3 occasions, 6 designs, filterable | ✅ |
| Editor with four panels: front / inside left / inside right / back | ✅ |
| Edit recipient, headline, message and signature in place | ✅ |
| Typeface, size, colour, alignment, bold, line height | ✅ |
| 200-character limit with live counter and empty-block warning | ✅ |
| Photo: upload, replace, remove, reset framing | ✅ JPG / PNG / WebP, 8 MB, EXIF corrected |
| Photo: drag to reframe, slider to zoom, never stretched | ✅ crop is constrained in the data model |
| Print checks: overflow, trim proximity, contrast, photo DPI, empty text | ✅ errors and warnings |
| **Print-ready PDF** — A5 folded card, 2 × A4 landscape, 300 DPI, 3 mm bleed, trim marks, fold mark | ✅ |
| PNG export at 300 DPI | ✅ |
| Undo / redo | ✅ |
| Suggested messages in English and Chinese (23 entries) | ✅ |
| Responsive layout, 980 / 560 px breakpoints | ✅ |
| QR code, saved drafts | ⛔ out of scope for this stage |

## How the export works

Each panel is drawn with Konva at 300 DPI, so the PDF matches the on-screen
preview exactly. Two sheets are produced:

- **Outside** — back cover (left), front cover (right)
- **Inside** — the two inner panels

Each sheet is 303 × 216 mm: an A4 landscape page plus 3 mm of bleed on every side.
Trim marks sit outside the trim box and a fold mark sits at the centre, so the
card can be trimmed and folded by hand.

Text is rasterised rather than embedded as a font. That is a deliberate trade:
it removes any chance of a font substitution changing the layout, and avoids
shipping a CJK font subset in the browser.

## Layout of the source

```
src/
  types.ts              card document model (millimetres, layers)
  App.tsx               page state: home / templates / editor / export
  state.ts              document state, undo history, image loading
  data/templates.ts     6 templates, font stacks
  data/greetings.ts     bilingual message library
  lib/renderer.ts       Konva drawing, shared by preview and export
  lib/photo.ts          upload validation, EXIF, downscaling
  lib/photoMath.ts      crop, DPI and bounds arithmetic (pure)
  lib/photoActions.ts   drag / reset / remove patches
  lib/checks.ts         print checks
  lib/export.ts         PDF and PNG output
  components/           Home, Gallery, CardStage, Inspector, ExportView
```

Conventions and ownership are in [CONTRACT.md](./CONTRACT.md); integration rules
are in [INTEGRATION.md](./INTEGRATION.md).

## Tests

`pnpm test` runs three suites:

- `test-photo` — crop arithmetic, zoom, pan clamping, DPI
- `test-checks` — contrast against the real background, safe-area measurement, every template
- `test-pdf` — page geometry, two pages, MediaBox, file header

They all run in Node; the canvas is stubbed where text measurement is needed.
