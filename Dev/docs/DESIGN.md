# ChartSense — Living Design Document

- **License:** `MIT` · **Synced Version:** `1.0.0` (`2026-12-25`)

## 1. Core Workflow (`v1.0.0`)
1. **Local Data Import & 8 Civic Templates:** Paste or drop a CSV/TSV table (`<= 5,000` rows) locally or pick from 8 built-in civic templates, toggle up to `5` numeric comparison columns, reorder legend/primary series, and sort rows (`source`, `label-asc`/`desc`, `value-asc`/`desc`) with sort-invariant source-order summaries.
2. **Accessible Multi-Series Charting & Themes:** Render grouped Bars, dashed multi-Line overlays, or multi-Series Scatter plots with inline SVG legend, nice round Y-axis ticks, clamped threshold reference lines, `PLOT_X_INSET = 16` focus-ring clearance, and three contrast-verified themes (`Light Standard`, `Dark High-Contrast`, `Print Monochrome`).
3. **Keyboard & Audio Exploration:** `ArrowLeft`/`ArrowRight`/`Home`/`End` step through category points while `ArrowUp`/`ArrowDown` or `S` switch active series—updating `#status-banner` via debounced `aria-live`, highlighting the active table row/cell, and playing or exporting pitch-mapped Web Audio tones (`Play Audio Sweep` / `P`, **Export Audio (.wav)**).
4. **One-Click Portable Exports, Hardening & Batch CLI:** Export a self-contained themed WCAG HTML bundle (`<a class="cs-skip">`, `<main>`, `forced-colors`, tactile `1in` `@media print`), standalone SVG, `.wav` stem, or `.chartsense.json` (`v1.0.0`) backed by an 8-point WCAG 2.2 AA preflight panel and zero-dep Python batch CLI (`--batch-dir`, `--out-dir`, `--with-wav`, `--auto-alt`, `--audit --strict`).

## 2. Explicit Non-Goals
- No statistical forecasting, medical/financial advice, cloud hosting, or external CDN calls.
