# ChartSense — Tasklist

- [x] Implement zero-dep RFC 4180 CSV/TSV parser (`<= 5,000` row cap) and civic sample presets (`v0.1.0`)
- [x] Implement Bar/Line/Scatter SVG generator with Okabe-Ito palette, redundant SVG patterns/markers, and 7-point WCAG preflight (`v0.1.0`)
- [x] Implement linear/log Web Audio sonification, keyboard point explorer, debounced `aria-live` status, and HTML/SVG/JSON bundle export (`v0.1.0`)
- [x] Implement zero-dependency Python 3.12+ CLI (`--audit --strict`) and full unit + Playwright Stage 2 live browser QA (`v0.1.0`)
- [x] Add multi-series grouped bars, dashed multi-line overlays, inline legend, and series toggle/reorder controls (`v0.2.0`)
- [x] Add Light Standard, Dark High-Contrast, and Print Monochrome WCAG-verified themes across SVG, HTML exports & audit (`v0.2.0`)
- [x] Add aligned row sorting (`label`/`value`), `PLOT_X_INSET = 16` focus-ring clearance, and mobile table scroll wrapper (`v0.2.0`)
- [x] Add Python CLI multi-series/theme/sort parity (`chartsense_render.py`) and expand Vitest, CLI & Playwright Stage 2 QA (`v0.2.0`)
- [x] [P1 | Miles | 🐛 Data Accuracy & A11y] `trendSummary.ts`: compute `direction` (`rising`/`falling`/`steady`) from unsorted `sourceIndex` order and disclose active display sort order (`v0.3.0`).
- [x] [P1 | Miles | 🎨 Visual QA & Category Parity] `axisScale.ts` + `shellTemplate.ts` + `main.css`: snap Y-axis grid ticks to nice round intervals, widen `"Sample civic dataset"` native `<select>` across 2 columns, and balance 4-col desktop rows (`v0.3.0`).
- [x] Add threshold/target reference line annotations with contrast-verified pill labels, axis-bound expansion, and attainment summary counts (`v0.3.0`).
- [x] Add tactile high-legibility `@media print` 1-inch margin stylesheet (`Atkinson Hyperlegible` fallback) to workbench and exported HTML bundles (`v0.3.0`).
- [x] Add offline 16-bit mono PCM `.wav` sonification stem export (`wavExport.ts` + `chartsense_audio.py` + `--out-wav`) and CLI parity tests (`v0.3.0`).
- [x] Expand civic template library from 4 to 8 datasets (transit on-time, water lead sampling, food pantry, ADA curb ramps) (`v1.0.0`).
- [x] Add 8th WCAG 2.2 AA preflight check (`wcag-labels`: unique labels + zero skipped rows) and harden exports with `<main>`, skip-to-table link, `forced-colors`, and `prefers-reduced-motion` (`v1.0.0`).
- [x] Clamp SVG threshold pill X coordinate inside chart bounds across both TypeScript and Python renderers (`v1.0.0`).
- [x] Add batch CLI directory processing (`chartsense_batch.py`: `--batch-dir`, `--out-dir`, `--with-wav`, `--auto-alt`, `index.html`, `batch_report.json`) and 7-check `--audit --strict` (`v1.0.0`).
