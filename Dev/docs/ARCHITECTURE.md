# ChartSense — System Architecture

- **Composition Root:** `Dev/src/main.ts` wires local storage, civic samples, SVG builder, pitch/audio sonification, WCAG audit, and bundle exporters into `mountChartSense`.
- **Core Layer (`Dev/src/core/`):** Domain schemas (`types.ts`), Okabe-Ito palette & WCAG luminance contrast math (`palette.ts`), RFC 4180 CSV/TSV parser (`csvParser.ts`), built-in samples (`samples.ts`), local persistence (`storage.ts`), and offline SW registration (`pwaRegister.ts`).
- **Feature Slices (`Dev/src/features/`):** `chart/` (`svgBuilder.ts`, `trendSummary.ts`, `wcagAudit.ts`), `sonify/` (`pitchMap.ts`, `audioEngine.ts`), `export/` (`bundleExport.ts`), and `ui/` (`announcer.ts`, `shellTemplate.ts`, `appUi.ts`).
- **CLI Layer (`Dev/cli/`):** Zero-dependency Python 3.12+ module (`chartsense_cli.py`) generating accessible SVG and self-contained HTML bundles with `--audit --strict` parity.
