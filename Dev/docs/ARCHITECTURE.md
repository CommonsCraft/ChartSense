# ChartSense — System Architecture

- **Composition Root:** `Dev/src/main.ts` wires local storage, civic samples, multi-series transforms, themed SVG builder, pitch/audio sonification, WCAG audit, and bundle exporters into `mountChartSense`.
- **Core Layer (`Dev/src/core/`):** Domain schemas (`types.ts`), multi-theme WCAG contrast tokens (`palette.ts`), RFC 4180 CSV/TSV parser (`csvParser.ts`), multi-series normalization/sorting/reordering (`seriesTransform.ts`), built-in samples (`samples.ts`), local persistence (`storage.ts`), and offline SW registration (`pwaRegister.ts`).
- **Feature Slices (`Dev/src/features/`):** `chart/` (`svgPrimitives.ts`, `svgBuilder.ts`, `trendSummary.ts`, `wcagAudit.ts`), `sonify/` (`pitchMap.ts`, `audioEngine.ts`), `export/` (`bundleExport.ts`), and `ui/` (`announcer.ts`, `seriesControls.ts`, `exportActions.ts`, `shellTemplate.ts`, `appUi.ts`).
- **CLI Layer (`Dev/cli/`):** Zero-dependency Python 3.12+ modules (`chartsense_cli.py`, `chartsense_render.py`) generating themed multi-series SVGs and self-contained HTML bundles with `--y-cols`, `--theme`, `--sort`, and `--audit --strict` parity.
