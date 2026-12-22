# ChartSense — Feature Ledger & Code Map

**Synced Version:** `0.3.0` (`2026-12-22`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Local CSV / TSV Parser | Shipped | `0.1.0` | `Dev/src/core/csvParser.ts` | Zero-dep RFC 4180 CSV/TSV parser with `5,000`-row guard & numeric column detection |
| Multi-Series Transforms & Sorting | Shipped | `0.2.0` | `Dev/src/core/seriesTransform.ts` | Up to 5 deduplicated series, aligned row sorting (`sourceIndex` preserved), and reordering |
| Okabe-Ito & 3-Theme Contrast Palette | Shipped | `0.2.0` | `Dev/src/core/palette.ts` | Light Standard, Dark High-Contrast & Print Monochrome swatches + `>=4.5:1` threshold tokens |
| Nice-Interval Y-Axis Scale | Shipped | `0.3.0` | `Dev/src/features/chart/axisScale.ts` | Clean round ticks (`1, 2, 2.5, 5 × 10^n`) spanning data and optional threshold lines |
| Grouped Bar / Multi-Line / Scatter SVG | Shipped | `0.3.0` | `Dev/src/features/chart/svgBuilder.ts`, `svgPrimitives.ts` | Inline legend, `<pattern>` fills, dasharrays, markers, threshold pill & `PLOT_X_INSET = 16` |
| Sort-Invariant Trend & Threshold Summary | Shipped | `0.3.0` | `Dev/src/features/chart/trendSummary.ts` | Source-order trend direction, active sort disclosure & target attainment count |
| 7-Point WCAG 2.2 AA Preflight | Shipped | `0.3.0` | `Dev/src/features/chart/wcagAudit.ts` | Live validation of title, alt, labels, multi-series encodings, swatch + threshold contrast & audio |
| Linear / Log Pitch & Offline WAV Export | Shipped | `0.3.0` | `Dev/src/features/sonify/` | `[110, 1760]` Hz sweep + 16-bit mono 22.05 kHz PCM `.wav` stem download |
| Keyboard Navigation + Table Sync | Shipped | `0.2.0` | `Dev/src/features/ui/appUi.ts`, `seriesControls.ts` | Native HTML controls + Arrow/Up/Down/S/Home/End stepping synced to table & `aria-live` host |
| Tactile Print & HTML/SVG/JSON Export | Shipped | `0.3.0` | `Dev/src/features/export/bundleExport.ts` | Self-contained HTML bundle with `@page { margin: 1in; }` Atkinson Hyperlegible print CSS |
| Offline PWA Manifest & Worker | Shipped | `0.1.0` | `Dev/public/sw.js` | Cache-first offline install manifest and app-shell service worker (`chartsense-v0.3.0`) |
| Cross-Platform Python CLI | Shipped | `0.3.0` | `Dev/cli/chartsense_cli.py`, `chartsense_render.py`, `chartsense_audio.py` | Zero-dep Windows/Linux CLI with `--y-cols`, `--theme`, `--sort`, `--threshold`, `--out-wav` & `--strict` |
