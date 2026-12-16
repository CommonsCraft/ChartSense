# ChartSense — Living Design Document

- **License:** `MIT` · **Synced Version:** `0.1.0` (`2026-12-16`)

## 1. Core Workflow (`v0.1.0` Vertical Slice)
1. **Local Data Import:** Paste or drop a CSV/TSV table (`<= 5,000` rows) in-browser with zero network upload.
2. **Accessible Chart Builder:** Choose Bar, Line, or Scatter with Okabe-Ito colorblind-safe palettes + distinct SVG `<pattern>` fills and markers, plus editable `title`, `alt` summary, and axis units.
3. **Keyboard & Audio Exploration:** Arrow-key navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`) across data points updates `#status-banner` via debounced `aria-live`, highlights the paired HTML table row, and plays pitch-mapped Web Audio tones across configurable linear or logarithmic frequency ranges (`Play Audio Sweep` / `P`).
4. **One-Click Portable Exports & Preflight:** Export a self-contained accessible HTML bundle (`<figure>`, `<svg role="img">`, plain-English trend summary, toggleable `<table>`), standalone SVG, or `.chartsense.json` project file backed by a 7-point WCAG 2.2 AA preflight panel and zero-dep Python CLI.

## 2. Explicit Non-Goals
- No statistical forecasting, medical/financial advice, cloud hosting, or external CDN calls.
