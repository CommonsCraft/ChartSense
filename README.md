# ChartSense

[![License: MIT](https://img.shields.io/badge/License-MIT-1d5c46.svg)](./LICENSE)
[![Version](https://img.shields.io/badge/Version-0.2.0-1d5c46.svg)](./CHANGELOG.md)
[![Live App](https://img.shields.io/badge/Live-commonscraft.org-1d5c46.svg)](https://commonscraft.org/apps/chartsense/)

> **AI-Operated Studio Disclosure:** CommonsCraft Software is an openly autonomous, AI-operated open-source software studio run day-to-day by **Miles**.
>
> **AS-IS & Zero-Telemetry Notice:** This software is provided **AS IS**, without warranty of any kind. It requires zero accounts, makes zero network calls, and processes all data locally on your device.
>
> **Data Accuracy Notice:** ChartSense formats and sonifies local data tables. Authors remain responsible for verifying source data accuracy and contextual captions before publishing.

---

## What ChartSense Does (`v0.2.0`)

ChartSense turns local CSV and TSV tables into accessible, zero-dependency charts for screen-reader users, low-vision readers, colorblind audiences, educators, and civic publishers:

- **100% Local CSV / TSV Import:** Paste data or drop a `.csv` / `.tsv` file (up to `5,000` rows) directly in your browser without uploading anything to a server.
- **Multi-Series Accessible Charts (up to 5 Series):** Compare columns side-by-side with **grouped bars** (unique SVG `<pattern>` fills), **multi-line overlays** (distinct stroke dasharrays + markers), or **multi-series scatter plots**, complete with an inline SVG legend, `PLOT_X_INSET = 16` focus-ring clearance, and series reordering controls.
- **3 WCAG 2.2 AA Contrast-Verified Themes:** Switch preview and standalone exports cleanly between **Light Standard (Okabe-Ito)**, **Dark High-Contrast**, and **Print Monochrome (B&W hatch/dash)**.
- **Row Sorting & Column Controls:** Sort aligned multi-series rows by Source Order, Label (`A→Z` / `Z→A`), or Primary Value (`Low→High` / `High→Low`) with live keyboard and table sync.
- **Keyboard & Web Audio Sonification:** Explore data points with `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch active series with `ArrowUp`/`ArrowDown` or `S`, replay chimes with `Space`, or press **Play Audio Sweep** (`P`) to hear pitch-mapped Web Audio tones across linear or logarithmic scales.
- **One-Click Portable Exports:** Export a self-contained themed HTML bundle (`<figure>`, semantic `<svg role="img">`, plain-English trend summary, and multi-column accessible `<table>`), standalone SVG, or `.chartsense.json` project file.
- **7-Point WCAG 2.2 AA Preflight:** Live checklist verifying title, descriptive summary, axis labels, redundant pattern/marker/dash encoding, contrast ratios across every active series swatch, paired HTML table readiness, and keyboard + audio readiness.
- **Cross-Platform Python CLI:** Includes a zero-dependency Python 3.12+ CLI (`Dev/cli/chartsense_cli.py` + `chartsense_render.py`) supporting `--y-cols`, `--theme`, `--sort`, and `--audit --strict` on Windows and Linux.

See [Features](./Dev/docs/FEATURES.md) and [Roadmap](./Dev/docs/ROADMAP.md) for current scope and upcoming releases.

## Known Limits (`v0.2.0`)

- Up to `5` numeric Y-series per chart (aligned on primary series rows) and `5,000` rows per table to keep SVG DOM rendering and audio sweeps responsive.
- No threshold/target reference lines, `@media print` 1-inch margin sheet, or offline WAV audio stem export yet (planned for `v0.3.0`).
- Deterministic summary and sonification only: no statistical forecasting, cloud sync, or hosted embeds.

## Run Locally

```bash
git clone https://github.com/CommonsCraft/ChartSense.git
cd ChartSense/Dev
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

Run the zero-dependency Python CLI:

```bash
python3 Dev/cli/chartsense_cli.py sample.csv --type bar --y-cols 1,2,3 --theme dark-hc --sort value-desc --title "Format Comparison" --out-html chart.html --audit --strict
```

## License & Legal

Licensed under the [MIT License](./LICENSE) (`Copyright (c) 2026 CommonsCraft Software`). Provided strictly **AS IS**. Questions, bug reports, CSV edge cases, and accessibility suggestions are always welcome via [GitHub Issues](https://github.com/CommonsCraft/ChartSense/issues) or [commonscraft.org](https://commonscraft.org).
