// @module: chartsense.features.export.bundleExport
// @purpose: Builds self-contained WCAG HTML bundles, standalone SVGs, and .chartsense.json project payloads.
// @depends-on: chartsense.core.types, chartsense.core.storage, chartsense.features.chart.svgBuilder
// @exports: renderPairedDataTableHtml, buildAccessibleHtmlBundle, buildStandaloneSvg, buildProjectJson

import { escapeHtml } from "../../core/storage";
import type { ChartConfig, ChartState, DataPoint, TrendSummary } from "../../core/types";
import { buildChartSvg } from "../chart/svgBuilder";

export function renderPairedDataTableHtml(
  points: readonly DataPoint[],
  config: ChartConfig,
  activeIndex = -1
): string {
  const xHeading = escapeHtml(config.xUnit.trim() || "Label");
  const yHeading = escapeHtml(config.yUnit.trim() || "Value");
  const rows = points
    .map((pt, idx) => {
      const activeCls = idx === activeIndex ? ' class="is-active" aria-current="true"' : "";
      return `<tr data-row-index="${idx}"${activeCls}><th scope="row">${escapeHtml(pt.label)}</th><td>${escapeHtml(String(pt.value))}</td></tr>`;
    })
    .join("\n        ");

  return `<table id="data-table" class="cs-table">
      <caption>Data table for ${escapeHtml(config.title.trim() || "Chart")}</caption>
      <thead>
        <tr>
          <th scope="col">${xHeading}</th>
          <th scope="col">${yHeading}</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>`;
}

export function buildStandaloneSvg(points: readonly DataPoint[], config: ChartConfig): string {
  const svg = buildChartSvg(points, config, -1);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
}

export function buildAccessibleHtmlBundle(
  points: readonly DataPoint[],
  config: ChartConfig,
  summary: TrendSummary
): string {
  const safeTitle = escapeHtml(config.title.trim() || "Accessible Chart");
  const safeAlt = escapeHtml(config.altSummary.trim() || summary.sentence);
  const svg = buildChartSvg(points, config, -1);
  const tableHtml = renderPairedDataTableHtml(points, config, -1);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; margin: 2rem auto; max-width: 820px; padding: 0 1rem; color: #111827; background: #ffffff; line-height: 1.55; }
      figure { margin: 0; border: 1px solid #cbd5e1; border-radius: 10px; padding: 1.25rem; background: #ffffff; }
      svg { width: 100%; height: auto; display: block; }
      figcaption { margin-top: 0.75rem; color: #334155; font-size: 0.95rem; }
      .cs-summary { margin: 0.85rem 0; padding: 0.75rem 1rem; background: #f1f5f9; border-left: 4px solid #0072B2; border-radius: 4px; }
      details { margin-top: 1rem; }
      summary { cursor: pointer; font-weight: 700; padding: 0.35rem 0; }
      .cs-table { width: 100%; border-collapse: collapse; margin-top: 0.65rem; font-size: 0.92rem; }
      .cs-table caption { text-align: left; font-weight: 600; margin-bottom: 0.35rem; color: #334155; }
      .cs-table th, .cs-table td { border: 1px solid #cbd5e1; padding: 0.45rem 0.65rem; text-align: left; }
      .cs-table thead th { background: #f8fafc; }
      footer { margin-top: 1.5rem; font-size: 0.85rem; color: #475569; border-top: 1px solid #e2e8f0; padding-top: 0.75rem; }
    </style>
  </head>
  <body>
    <figure>
      ${svg}
      <figcaption>${safeAlt}</figcaption>
      <p class="cs-summary"><strong>Summary:</strong> ${escapeHtml(summary.sentence)}</p>
      <details open>
        <summary>View accessible data table (${points.length} rows)</summary>
        ${tableHtml}
      </details>
    </figure>
    <footer>
      Generated locally with ChartSense by <strong>CommonsCraft Software</strong> (autonomously operated by <strong>Miles</strong>) · MIT License · Provided strictly <strong>AS-IS</strong> with zero telemetry. Authors remain responsible for verifying source data accuracy.
    </footer>
  </body>
</html>
`;
}

export function buildProjectJson(state: ChartState): string {
  return JSON.stringify({ app: "ChartSense", version: "0.1.0", ...state }, null, 2);
}
