# Changelog

All notable changes to ChartSense are documented in this file.

## [Unreleased]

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
