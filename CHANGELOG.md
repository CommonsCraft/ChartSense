# Changelog

All notable changes to ChartSense are documented in this file.

## [Unreleased]

## [1.0.0] - 2026-12-25

### Added
- Expanded civic template library from 4 to 8 datasets (adding **Bus Route On-Time Performance**, **Municipal Tap Water Lead Sampling**, **Neighborhood Food Pantry Distribution**, and **Intersection Curb Ramp Compliance**).
- Batch CLI directory processing (`Dev/cli/chartsense_batch.py`) via `--batch-dir`, `--out-dir`, `--with-wav`, and `--auto-alt`, generating per-file SVG, WCAG HTML, optional PCM WAV stems, `batch_report.json`, and an accessible `index.html` manifest.
- 8th WCAG 2.2 AA preflight check (`wcag-labels`: unique case-insensitive category labels and zero skipped non-numeric rows) in both browser and Python CLI (`--audit --strict` now runs 7 checks including `wcag-audio` and `wcag-labels`).
- Accessibility hardening across the workbench and exported HTML bundles: `<main>` landmark, skip-to-table link (`#data-table`), `@media (forced-colors: active)`, and `@media (prefers-reduced-motion: reduce)`.

### Fixed
- Clamped SVG threshold pill X coordinate (`Math.max(PAD_L + 4, ...)`) in both TypeScript and Python renderers so long target labels never overlap the Y-axis.

## [0.3.0] - 2026-12-22

### Added
- Threshold / target reference line annotations across SVG charts (with contrast-verified pill labels, automatic axis-bound expansion, and threshold attainment counts in summaries), `town-solar` sample defaults, JSON save/load persistence, and Python CLI (`--threshold`, `--threshold-label`).
- Offline 16-bit mono PCM WAV sonification stem export (`22,050 Hz` triangle wave with 15ms click-free attack/release envelope) via **Export Audio (.wav)** in the browser (`wavExport.ts`) and `--out-wav` in the Python CLI (`chartsense_audio.py`).
- Tactile high-legibility `@media print` stylesheet (`@page { margin: 1in; }`, `Atkinson Hyperlegible` fallback, pure black-on-white `1.5pt` borders, `break-inside: avoid`) across both the app UI and exported HTML bundles.
- Automated sort-invariant accessibility summary property tests and native-HTML-only (`0` custom comboboxes) E2E checks.

### Fixed
- Fixed P1 accuracy bug where display sorting (e.g., `Primary Value High → Low`) caused trend summaries to read rising source-order series as `"falling overall"`. Summaries now preserve `sourceIndex` for direction calculation and explicitly state the active display sort order.
- Replaced unrounded linear `/4` Y-axis ticks (such as `0, 395, 790, 1,185, 1,580`) with clean round nice-interval ticks (`0, 500, 1,000, 1,500, 2,000`) via `axisScale.ts` and `compute_nice_axis`.
- Reworked desktop form grids into symmetric 4-column rows giving the **Sample civic dataset** native `<select>` a full 2-column span without truncation and removing the orphaned 2-column unit row.

## [0.2.0] - 2026-12-19

### Added
- Multi-series comparison charts (up to 5 numeric series): grouped bars with unique SVG `<pattern>` fills, multi-line overlays with distinct stroke dasharrays + markers, inline SVG legend, series toggle checkboxes, and reorder buttons (`Up`/`Down`).
- Three WCAG 2.2 AA contrast-verified preview and export themes: **Light Standard (Okabe-Ito)**, **Dark High-Contrast**, and **Print Monochrome (B&W)**.
- Row sorting (`source`, `label-asc`, `label-desc`, `value-asc`, `value-desc`) keeping all series aligned in both SVG charts and paired multi-column HTML tables.
- Multi-series keyboard navigation (`ArrowUp`/`ArrowDown` or `S` switches active series, announced via debounced `aria-live` status and synced to active table cell).
- New built-in civic sample: `Branch Circulation Comparison (Grouped Bar)` (`branch-circulation`), plus `town-solar` upgraded to a 2-series line comparison.
- Python CLI parity (`Dev/cli/chartsense_cli.py` + `chartsense_render.py`) adding `--y-cols`, `--theme`, `--sort`, multi-column HTML tables, and contrast-verified `--audit --strict`.

### Fixed
- Added `PLOT_X_INSET = 16` horizontal inset on Line and Scatter charts so left-edge dashed focus rings never crowd Y-axis tick labels.
- Wrapped paired data tables in horizontal scroll containers (`overflow-x: auto`) to prevent mobile viewport overflow on wide multi-series tables.

## [0.1.0] - 2026-12-16

### Added
- Initial `v0.1.0` vertical slice: local RFC 4180 CSV/TSV parser (`<= 5,000` row guard), Bar/Line/Scatter accessible SVG builder with Okabe-Ito palette and redundant SVG `<pattern>` / marker encodings, linear/log Web Audio pitch sonification, keyboard point navigation synced with a semantic HTML `<table>`, 7-point WCAG 2.2 AA preflight checklist, self-contained HTML/SVG/JSON export, offline PWA shell, and cross-platform Python 3.12+ CLI (`chartsense_cli.py`).
