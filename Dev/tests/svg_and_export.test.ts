// @module: chartsense.tests.svgAndExport
// @purpose: Vitest unit tests verifying Bar/Line/Scatter SVG geometry, XSS escaping, and self-contained HTML export.
// @depends-on: vitest, chartsense.core.types, chartsense.features.chart.svgBuilder, chartsense.features.chart.trendSummary, chartsense.features.chart.wcagAudit, chartsense.features.export.bundleExport
// @exports: none

import { describe, expect, it } from "vitest";
import type { ChartConfig, DataPoint } from "../src/core/types";
import { buildChartSvg } from "../src/features/chart/svgBuilder";
import { computeTrendSummary } from "../src/features/chart/trendSummary";
import { evaluateWcagPreflight } from "../src/features/chart/wcagAudit";
import { buildAccessibleHtmlBundle } from "../src/features/export/bundleExport";

const SAMPLE_POINTS: DataPoint[] = [
  { index: 0, label: "Jan", xNumeric: 1, value: 120, rawRow: ["Jan", "120"] },
  { index: 1, label: "Feb", xNumeric: 2, value: 185, rawRow: ["Feb", "185"] },
  { index: 2, label: "Mar", xNumeric: 3, value: 240, rawRow: ["Mar", "240"] }
];

const BASE_CONFIG: ChartConfig = {
  chartType: "bar",
  xCol: 0,
  yCol: 1,
  title: "Community Solar",
  altSummary: "Monthly solar output rising from Jan to Mar.",
  xUnit: "Month",
  yUnit: "kWh",
  paletteIndex: 0
};

describe("SVG chart builder and WCAG HTML bundle export", () => {
  it("renders bar, line, and scatter charts with pattern/marker encodings", () => {
    const barSvg = buildChartSvg(SAMPLE_POINTS, BASE_CONFIG, 1);
    expect(barSvg).toContain('role="img"');
    expect(barSvg).toContain("url(#pat-diag)");
    expect(barSvg).toContain('data-point-index="1"');

    const lineSvg = buildChartSvg(SAMPLE_POINTS, { ...BASE_CONFIG, chartType: "line" }, -1);
    expect(lineSvg).toContain("<polyline");

    const scatterSvg = buildChartSvg(
      SAMPLE_POINTS,
      { ...BASE_CONFIG, chartType: "scatter", paletteIndex: 2 },
      0
    );
    expect(scatterSvg).toContain("<polygon");
  });

  it("escapes injected script tags in labels, titles, and exported HTML bundles", () => {
    const xssPoints: DataPoint[] = [
      { index: 0, label: '<script>alert("x")</script>', xNumeric: null, value: 50, rawRow: [] }
    ];
    const xssConfig: ChartConfig = {
      ...BASE_CONFIG,
      title: '<img src=x onerror="bad()">'
    };
    const summary = computeTrendSummary(xssPoints, 0, "Units");
    const html = buildAccessibleHtmlBundle(xssPoints, xssConfig, summary);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img ");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("autonomously operated by <strong>Miles</strong>");
    expect(html).toContain("<table");
    expect(html.replaceAll("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:\/\//);
  });

  it("passes all 7 WCAG preflight checks on complete chart metadata", () => {
    const items = evaluateWcagPreflight(SAMPLE_POINTS, BASE_CONFIG, {
      scaleMode: "linear",
      minHz: 220,
      maxHz: 880,
      stepMs: 260
    });
    expect(items).toHaveLength(7);
    expect(items.every((item) => item.passed)).toBe(true);
  });
});
