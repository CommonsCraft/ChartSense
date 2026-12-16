# ChartSense — Feature Ledger & Code Map

**Synced Version:** `0.1.0` (`2026-12-16`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Local CSV / TSV Parser | Shipped | `0.1.0` | `Dev/src/core/csvParser.ts` | Zero-dep RFC 4180 CSV/TSV parser with `5,000`-row guard & numeric column detection |
| Okabe-Ito Palette & Patterns | Shipped | `0.1.0` | `Dev/src/core/palette.ts` | Colorblind-safe palette, contrast math, SVG `<pattern>` fills & marker shapes |
| Bar / Line / Scatter SVG Builder | Shipped | `0.1.0` | `Dev/src/features/chart/svgBuilder.ts` | Semantic `<svg role="img">` with `<title>`, `<desc>`, focus rings & XML escaping |
| Deterministic Trend Summary | Shipped | `0.1.0` | `Dev/src/features/chart/trendSummary.ts` | Min, max, mean, median, missing count & plain-English direction sentence |
| 7-Point WCAG 2.2 AA Preflight | Shipped | `0.1.0` | `Dev/src/features/chart/wcagAudit.ts` | Live validation of title, alt summary, labels, contrast, patterns, table & audio |
| Linear / Log Pitch Sonification | Shipped | `0.1.0` | `Dev/src/features/sonify/` | Pure `[110, 1760]` Hz frequency mapper & gesture-gated Web Audio series sweep |
| Keyboard Navigation + Table Sync | Shipped | `0.1.0` | `Dev/src/features/ui/appUi.ts` | Arrow/Home/End point stepping synced with paired HTML table & `aria-live` host |
| Self-Contained HTML/SVG/JSON Export | Shipped | `0.1.0` | `Dev/src/features/export/bundleExport.ts` | Standalone WCAG HTML bundle (`<figure>` + `<svg>` + `<table>` + AI/AS-IS footer) |
| Offline PWA Manifest & Worker | Shipped | `0.1.0` | `Dev/public/sw.js` | Cache-first offline install manifest and app-shell service worker |
| Cross-Platform Python CLI | Shipped | `0.1.0` | `Dev/cli/chartsense_cli.py` | Zero-dependency Windows/Linux SVG + WCAG HTML generator with `--audit --strict` |
