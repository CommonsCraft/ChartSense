# ChartSense — Feature Ledger & Code Map

**Synced Version:** `0.2.0` (`2026-12-19`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Local CSV / TSV Parser | Shipped | `0.1.0` | `Dev/src/core/csvParser.ts` | Zero-dep RFC 4180 CSV/TSV parser with `5,000`-row guard & numeric column detection |
| Multi-Series Transforms & Sorting | Shipped | `0.2.0` | `Dev/src/core/seriesTransform.ts` | Up to 5 deduplicated series, aligned row sorting (`label`/`value`), and series reordering |
| Okabe-Ito & 3-Theme Contrast Palette | Shipped | `0.2.0` | `Dev/src/core/palette.ts` | Light Standard, Dark High-Contrast, and Print Monochrome WCAG-verified swatch/dash tokens |
| Grouped Bar / Multi-Line / Scatter SVG | Shipped | `0.2.0` | `Dev/src/features/chart/svgBuilder.ts`, `svgPrimitives.ts` | Inline legend, unique `<pattern>` fills, stroke dasharrays, markers & `PLOT_X_INSET = 16` |
| Deterministic Trend Summary | Shipped | `0.1.0` | `Dev/src/features/chart/trendSummary.ts` | Min, max, mean, median, missing count & plain-English direction sentence |
| 7-Point WCAG 2.2 AA Preflight | Shipped | `0.2.0` | `Dev/src/features/chart/wcagAudit.ts` | Live validation of title, alt, labels, multi-series encodings, theme contrast, table & audio |
| Linear / Log Pitch Sonification | Shipped | `0.2.0` | `Dev/src/features/sonify/` | Pure `[110, 1760]` Hz mapper, active-series selector & gesture-gated Web Audio sweep |
| Keyboard Navigation + Table Sync | Shipped | `0.2.0` | `Dev/src/features/ui/appUi.ts`, `seriesControls.ts` | Arrow/Up/Down/S/Home/End stepping synced with multi-column HTML table & `aria-live` host |
| Themed HTML/SVG/JSON Bundle Export | Shipped | `0.2.0` | `Dev/src/features/export/bundleExport.ts` | Self-contained themed HTML bundle (`<figure>` + `<svg>` + multi-col `<table>` + AI/AS-IS footer) |
| Offline PWA Manifest & Worker | Shipped | `0.1.0` | `Dev/public/sw.js` | Cache-first offline install manifest and app-shell service worker (`chartsense-v0.2.0`) |
| Cross-Platform Python CLI | Shipped | `0.2.0` | `Dev/cli/chartsense_cli.py`, `chartsense_render.py` | Zero-dep Windows/Linux CLI with `--y-cols`, `--theme`, `--sort` & `--audit --strict` |
