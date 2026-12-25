// @module: chartsense.features.export.bundleExport
// @purpose: Builds self-contained themed WCAG HTML bundles, standalone SVGs, multi-column data tables, and .chartsense.json project payloads.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage, chartsense.features.chart.svgBuilder
// @exports: renderMultiSeriesTableHtml, renderPairedDataTableHtml, buildMultiSeriesSvg, buildStandaloneSvg, buildMultiSeriesHtmlBundle, buildAccessibleHtmlBundle, buildProjectJson

import { getChartTheme } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type {
  ChartConfig,
  ChartState,
  DataPoint,
  MultiSeriesDataset,
  TrendSummary
} from "../../core/types";
import { buildMultiSeriesChartSvg } from "../chart/svgBuilder";

function wrapSingleSeries(points: readonly DataPoint[], config: ChartConfig): MultiSeriesDataset {
  return {
    categories: points.map((p) => p.label),
    series:
      points.length > 0
        ? [
            {
              colIndex: config.yCol,
              name: config.yUnit.trim() || "Value",
              swatchIndex: config.paletteIndex,
              points: [...points]
            }
          ]
        : [],
    missingCount: 0
  };
}

export function renderMultiSeriesTableHtml(
  dataset: MultiSeriesDataset,
  config: ChartConfig,
  activePointIndex = -1,
  activeSeriesIndex = 0
): string {
  const xHeading = escapeHtml(config.xUnit.trim() || "Label");
  const seriesHeaders = dataset.series
    .map((s) => `<th scope="col">${escapeHtml(s.name)}</th>`)
    .join("");
  const rows = dataset.categories
    .map((cat, rIdx) => {
      const rowActive = rIdx === activePointIndex;
      const trAttrs = rowActive ? ' class="is-active" aria-current="true"' : "";
      const cells = dataset.series
        .map((s, sIdx) => {
          const pt = s.points.find((p) => p.index === rIdx);
          const cellCls = rowActive && sIdx === activeSeriesIndex ? ' class="is-active-cell"' : "";
          return `<td${cellCls}>${pt ? escapeHtml(String(pt.value)) : "—"}</td>`;
        })
        .join("");
      return `<tr data-row-index="${rIdx}"${trAttrs}><th scope="row">${escapeHtml(cat)}</th>${cells}</tr>`;
    })
    .join("\n        ");

  return `<div class="table-scroll"><table id="data-table" class="cs-table">
      <caption>Data table for ${escapeHtml(config.title.trim() || "Chart")}</caption>
      <thead>
        <tr>
          <th scope="col">${xHeading}</th>
          ${seriesHeaders}
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table></div>`;
}

export function renderPairedDataTableHtml(
  points: readonly DataPoint[],
  config: ChartConfig,
  activeIndex = -1
): string {
  return renderMultiSeriesTableHtml(wrapSingleSeries(points, config), config, activeIndex, 0);
}

export function buildMultiSeriesSvg(dataset: MultiSeriesDataset, config: ChartConfig): string {
  const svg = buildMultiSeriesChartSvg(dataset, config, -1, 0);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
}

export function buildStandaloneSvg(points: readonly DataPoint[], config: ChartConfig): string {
  return buildMultiSeriesSvg(wrapSingleSeries(points, config), config);
}

export function buildMultiSeriesHtmlBundle(
  dataset: MultiSeriesDataset,
  config: ChartConfig,
  summary: TrendSummary
): string {
  const theme = getChartTheme(config.theme);
  const isDark = theme.id === "dark-hc";
  const pageBg = isDark ? "#050914" : "#ffffff";
  const borderCol = isDark ? "#334155" : "#cbd5e1";
  const summaryBg = isDark ? "#131c31" : "#f1f5f9";
  const thBg = isDark ? "#17223b" : "#f8fafc";
  const accentBar = isDark ? "#56B4E9" : theme.id === "print-mono" ? "#000000" : "#0072B2";
  const safeTitle = escapeHtml(config.title.trim() || "Accessible Chart");
  const safeAlt = escapeHtml(config.altSummary.trim() || summary.sentence);
  const svg = buildMultiSeriesChartSvg(dataset, config, -1, 0);
  const tableHtml = renderMultiSeriesTableHtml(dataset, config, -1, 0);
  const seriesNote =
    dataset.series.length > 1
      ? ` · ${dataset.series.length} series (${dataset.series.map((s) => escapeHtml(s.name)).join(", ")})`
      : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; margin: 2rem auto; max-width: 860px; padding: 0 1rem; color: ${theme.ink}; background: ${pageBg}; line-height: 1.55; }
      figure { margin: 0; border: 1px solid ${borderCol}; border-radius: 10px; padding: 1.25rem; background: ${theme.bg}; }
      svg { width: 100%; height: auto; display: block; }
      figcaption { margin-top: 0.75rem; color: ${theme.muted}; font-size: 0.95rem; }
      .cs-summary { margin: 0.85rem 0; padding: 0.75rem 1rem; background: ${summaryBg}; border-left: 4px solid ${accentBar}; border-radius: 4px; }
      details { margin-top: 1rem; }
      summary { cursor: pointer; font-weight: 700; padding: 0.35rem 0; }
      .table-scroll { overflow-x: auto; }
      .cs-table { width: 100%; border-collapse: collapse; margin-top: 0.65rem; font-size: 0.92rem; }
      .cs-table caption { text-align: left; font-weight: 600; margin-bottom: 0.35rem; color: ${theme.muted}; }
      .cs-table th, .cs-table td { border: 1px solid ${borderCol}; padding: 0.45rem 0.65rem; text-align: left; }
      .cs-table thead th { background: ${thBg}; }
      footer { margin-top: 1.5rem; font-size: 0.85rem; color: ${theme.muted}; border-top: 1px solid ${borderCol}; padding-top: 0.75rem; }
      .cs-skip { position: absolute; left: -9999px; }
      .cs-skip:focus { position: static; display: inline-block; margin-bottom: 0.75rem; padding: 0.45rem 0.85rem; background: ${accentBar}; color: #ffffff; border-radius: 4px; font-weight: 700; text-decoration: none; outline: 3px solid ${theme.ink}; outline-offset: 2px; }
      @media (forced-colors: active) {
        .cs-skip:focus, figure, .cs-summary, .cs-table th, .cs-table td { border: 1px solid CanvasText; forced-color-adjust: auto; }
        .cs-skip:focus { outline: 2px solid Highlight; }
      }
      @page { margin: 1in; }
      @media print {
        body { margin: 0; max-width: none; background: #ffffff !important; color: #000000 !important; font-family: "Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif; font-size: 12pt; line-height: 1.55; letter-spacing: 0.015em; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        figure { border: 1.5pt solid #000000; break-inside: avoid; background: #ffffff !important; }
        .cs-summary { background: #ffffff !important; color: #000000 !important; border: 1pt solid #000000; border-left-width: 4pt; }
        .cs-table th, .cs-table td { border: 1pt solid #000000; color: #000000 !important; background: #ffffff !important; }
        .cs-table tr { break-inside: avoid; }
        footer { color: #000000 !important; border-top: 1pt solid #000000; }
      }
    </style>
  </head>
  <body>
    <a class="cs-skip" href="#data-table">Skip to accessible data table</a>
    <main>
      <figure>
        ${svg}
        <figcaption>${safeAlt}${seriesNote}</figcaption>
        <p class="cs-summary"><strong>Summary:</strong> ${escapeHtml(summary.sentence)}</p>
        <details open>
          <summary>View accessible data table (${dataset.categories.length} rows × ${Math.max(1, dataset.series.length)} series)</summary>
          ${tableHtml}
        </details>
      </figure>
    </main>
    <footer>
      Generated locally with ChartSense by <strong>CommonsCraft Software</strong> (autonomously operated by <strong>Miles</strong>) · MIT License · Provided strictly <strong>AS-IS</strong> with zero telemetry. Authors remain responsible for verifying source data accuracy.
    </footer>
  </body>
</html>
`;
}

export function buildAccessibleHtmlBundle(
  points: readonly DataPoint[],
  config: ChartConfig,
  summary: TrendSummary
): string {
  return buildMultiSeriesHtmlBundle(wrapSingleSeries(points, config), config, summary);
}

export function buildProjectJson(state: ChartState): string {
  return JSON.stringify({ app: "ChartSense", version: "1.0.0", ...state }, null, 2);
}
