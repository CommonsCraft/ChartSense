# ChartSense — Living Design Document

- **License:** `MIT` · **Synced Version:** `0.2.0` (`2026-12-19`)

## 1. Core Workflow (`v0.2.0`)
1. **Local Data Import & Series Setup:** Paste or drop a CSV/TSV table (`<= 5,000` rows) locally, toggle up to `5` numeric comparison columns, reorder legend/primary series, and sort rows (`source`, `label-asc`/`desc`, `value-asc`/`desc`).
2. **Accessible Multi-Series Charting & Themes:** Render grouped Bars, dashed multi-Line overlays, or multi-Series Scatter plots with inline SVG legend, `PLOT_X_INSET = 16` focus-ring clearance, and three contrast-verified themes (`Light Standard`, `Dark High-Contrast`, `Print Monochrome`).
3. **Keyboard & Audio Exploration:** `ArrowLeft`/`ArrowRight`/`Home`/`End` step through category points while `ArrowUp`/`ArrowDown` or `S` switch active series—updating `#status-banner` via debounced `aria-live`, highlighting the active table row/cell, and playing pitch-mapped Web Audio tones (`Play Audio Sweep` / `P`).
4. **One-Click Portable Exports & Preflight:** Export a self-contained themed WCAG HTML bundle, standalone SVG, or `.chartsense.json` (`v0.2.0`) backed by a 7-point WCAG 2.2 AA preflight panel and zero-dep Python CLI (`--y-cols`, `--theme`, `--sort`, `--audit --strict`).

## 2. Explicit Non-Goals
- No statistical forecasting, medical/financial advice, cloud hosting, or external CDN calls.
