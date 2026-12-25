# ChartSense — Roadmap & Milestones

**Current Active Version:** `1.0.0`
**Next Target:** `1.1.0 / Maintenance`
**Last Updated:** `2026-12-25`

## 1. North Star Goal
Build `ChartSense` into a rock-solid, zero-telemetry `v1.0.0` accessible chart authoring, sonification, and WCAG bundle studio for nonprofits, schools, civic boards, and independent publishers.

## 2. Planned Milestones
- [x] `0.1.0` (`2026-12-16`) — Initial vertical slice: CSV/TSV import, Bar/Line/Scatter SVG with Okabe-Ito + redundant pattern/markers, linear/log Web Audio sonification, keyboard navigation synced to paired HTML `<table>`, 7-point WCAG preflight, HTML/SVG/JSON export, offline PWA, and Python CLI.
- [x] `0.2.0` (`2026-12-19`) — Multi-series comparison charts (grouped bars & multi-line overlays with per-series pattern/marker/dash keys + legend), 3 WCAG-verified export themes (`light`, `dark-hc`, `print-mono`), CSV row sorting & series reordering, `PLOT_X_INSET = 16` focus-ring fix, and Python CLI parity.
- [x] `0.3.0` (`2026-12-22`) — Sort-invariant trend summaries (`sourceIndex`), nice round Y-axis tick scaling, balanced 4-column desktop form grid, threshold/target reference line annotations, tactile `@media print` 1-inch high-legibility stylesheet, offline PCM `.wav` sonification stem export, and full Python CLI parity.
- [x] `1.0.0` (`2026-12-25`) — Full accessibility audit hardening (8-point WCAG preflight with unique-label/data-hygiene check, skip-to-table + `<main>` landmarks, `forced-colors` + `prefers-reduced-motion`, clamped threshold pill X), 8 civic templates, batch CLI directory processing (`chartsense_batch.py`), and `v1.0.0` graduation.
