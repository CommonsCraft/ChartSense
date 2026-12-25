// @module: chartsense.tests.svgAndExport
// @purpose: Vitest unit tests verifying multi-series SVG geometry, focus-ring inset, themes, XSS escaping, and HTML bundle export.
// @depends-on: vitest, chartsense.core.types, chartsense.features.chart.svgBuilder, chartsense.features.chart.trendSummary, chartsense.features.chart.wcagAudit, chartsense.features.export.bundleExport
// @exports: none

import { describe, expect, it } from "vitest";
import { parseDelimitedText } from "../src/core/csvParser";
import { SAMPLE_DATASETS } from "../src/core/samples";
import { extractMultiSeries } from "../src/core/seriesTransform";
import { createDefaultState } from "../src/core/storage";
import type { ChartConfig, DataPoint, MultiSeriesDataset } from "../src/core/types";
import { computeNiceAxis } from "../src/features/chart/axisScale";
import {
  buildChartSvg,
  buildMultiSeriesChartSvg,
  PLOT_X_INSET
} from "../src/features/chart/svgBuilder";
import { computeTrendSummary } from "../src/features/chart/trendSummary";
import { evaluateWcagPreflight } from "../src/features/chart/wcagAudit";
import {
  buildAccessibleHtmlBundle,
  buildMultiSeriesHtmlBundle,
  buildProjectJson,
  renderMultiSeriesTableHtml
} from "../src/features/export/bundleExport";

const SAMPLE_POINTS: DataPoint[] = [
  { index: 0, label: "Jan", xNumeric: 1, value: 120, rawRow: ["Jan", "120"] },
  { index: 1, label: "Feb", xNumeric: 2, value: 185, rawRow: ["Feb", "185"] },
  { index: 2, label: "Mar", xNumeric: 3, value: 240, rawRow: ["Mar", "240"] }
];

const MULTI_DATASET: MultiSeriesDataset = {
  categories: ["Jan", "Feb", "Mar"],
  missingCount: 0,
  series: [
    { colIndex: 1, name: "Print", swatchIndex: 0, points: SAMPLE_POINTS },
    {
      colIndex: 2,
      name: "Audio",
      swatchIndex: 1,
      points: [
        { index: 0, label: "Jan", xNumeric: 1, value: 60, rawRow: [] },
        { index: 1, label: "Feb", xNumeric: 2, value: 95, rawRow: [] },
        { index: 2, label: "Mar", xNumeric: 3, value: 110, rawRow: [] }
      ]
    }
  ]
};

const BASE_CONFIG: ChartConfig = {
  chartType: "bar",
  xCol: 0,
  yCol: 1,
  extraYCols: [],
  title: "Community Solar",
  altSummary: "Monthly solar output rising from Jan to Mar.",
  xUnit: "Month",
  yUnit: "kWh",
  paletteIndex: 0,
  theme: "light",
  sortMode: "source",
  thresholdValue: null,
  thresholdLabel: ""
};

describe("Multi-series SVG chart builder and WCAG HTML bundle export", () => {
  it("renders bar, line, and scatter charts with pattern/marker encodings", () => {
    const barSvg = buildChartSvg(SAMPLE_POINTS, BASE_CONFIG, 1);
    expect(barSvg).toContain('role="img"');
    expect(barSvg).toContain("url(#pat-s0)");
    expect(barSvg).toContain('data-point-index="1"');

    const lineSvg = buildChartSvg(SAMPLE_POINTS, { ...BASE_CONFIG, chartType: "line" }, 0);
    expect(lineSvg).toContain("<polyline");
    expect(lineSvg).toContain(`cx="${(76 + PLOT_X_INSET).toFixed(1)}"`);

    const scatterSvg = buildChartSvg(
      SAMPLE_POINTS,
      { ...BASE_CONFIG, chartType: "scatter", paletteIndex: 2 },
      0
    );
    expect(scatterSvg).toContain("<polygon");
  });

  it("renders grouped bars, dashed multi-line overlays, legend, and dark-hc/print-mono exports", () => {
    const grouped = buildMultiSeriesChartSvg(
      MULTI_DATASET,
      { ...BASE_CONFIG, theme: "dark-hc" },
      1,
      1
    );
    expect(grouped).toContain('class="cs-legend"');
    expect(grouped).toContain("url(#pat-s1)");
    expect(grouped).toContain('data-series-index="1"');
    expect(grouped).toContain("#0b1020");

    const multiLine = buildMultiSeriesChartSvg(
      MULTI_DATASET,
      { ...BASE_CONFIG, chartType: "line", theme: "print-mono" },
      0,
      0
    );
    expect(multiLine).toContain('stroke-dasharray="8 4"');
    expect(multiLine).toContain("Print Monochrome");

    const tableHtml = renderMultiSeriesTableHtml(MULTI_DATASET, BASE_CONFIG, 1, 1);
    expect(tableHtml).toContain('<th scope="col">Print</th>');
    expect(tableHtml).toContain('<th scope="col">Audio</th>');
    expect(tableHtml).toContain("is-active-cell");

    const summary = computeTrendSummary(SAMPLE_POINTS, 0, "Items");
    const bundle = buildMultiSeriesHtmlBundle(
      MULTI_DATASET,
      { ...BASE_CONFIG, theme: "dark-hc" },
      summary
    );
    expect(bundle).toContain("#050914");
    expect(bundle).toContain("2 series (Print, Audio)");
    expect(bundle.replaceAll("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:\/\//);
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

  it("passes all 8 WCAG preflight checks across multi-series dark-hc and print-mono configs", () => {
    for (const theme of ["light", "dark-hc", "print-mono"] as const) {
      const items = evaluateWcagPreflight(
        SAMPLE_POINTS,
        { ...BASE_CONFIG, theme },
        { scaleMode: "linear", minHz: 220, maxHz: 880, stepMs: 260 },
        MULTI_DATASET.series,
        0
      );
      expect(items).toHaveLength(8);
      expect(items.every((item) => item.passed)).toBe(true);
    }
  });

  it("verifies all 8 civic sample templates pass 8/8 WCAG checks across all 3 themes", () => {
    expect(SAMPLE_DATASETS).toHaveLength(8);
    for (const sample of SAMPLE_DATASETS) {
      const base = createDefaultState(sample.id);
      const table = parseDelimitedText(base.rawCsv);
      const dataset = extractMultiSeries(table, base.config);
      for (const theme of ["light", "dark-hc", "print-mono"] as const) {
        const items = evaluateWcagPreflight(
          dataset.series[0]?.points ?? [],
          { ...base.config, theme },
          base.sonify,
          dataset.series,
          dataset.missingCount
        );
        expect(items, `${sample.id} (${theme})`).toHaveLength(8);
        expect(
          items.every((item) => item.passed),
          `${sample.id} (${theme}): ${items
            .filter((i) => !i.passed)
            .map((i) => i.id)
            .join(", ")}`
        ).toBe(true);
      }
    }
  });

  it("flags duplicate category labels and skipped non-numeric rows in wcag-labels", () => {
    const dupPoints: DataPoint[] = [
      { index: 0, label: "North", xNumeric: null, value: 10, rawRow: [] },
      { index: 1, label: " north ", xNumeric: null, value: 20, rawRow: [] }
    ];
    const dupChecks = evaluateWcagPreflight(
      dupPoints,
      BASE_CONFIG,
      { scaleMode: "linear", minHz: 220, maxHz: 880, stepMs: 260 },
      [],
      1
    );
    const labelCheck = dupChecks.find((c) => c.id === "wcag-labels");
    expect(labelCheck?.passed).toBe(false);
    expect(labelCheck?.detail).toContain("duplicate category label");
    expect(labelCheck?.detail).toContain("skipped non-numeric row");
  });

  it("computes nice round Y-axis ticks and includes threshold reference values", () => {
    expect(computeNiceAxis(0, 1580, true).ticks).toEqual([0, 500, 1000, 1500, 2000]);
    expect(computeNiceAxis(0, 2480, true).ticks).toEqual([0, 500, 1000, 1500, 2000, 2500]);
    expect(computeNiceAxis(89, 128, false).ticks).toEqual([80, 90, 100, 110, 120, 130]);
    const expanded = computeNiceAxis(10, 100, true, 160);
    expect(expanded.maxY).toBeGreaterThanOrEqual(160);
  });

  it("renders escaped threshold reference lines and tactile 1in print CSS", () => {
    const cfg: ChartConfig = {
      ...BASE_CONFIG,
      thresholdValue: 200,
      thresholdLabel: '<Goal "2026">'
    };
    const svg = buildMultiSeriesChartSvg(MULTI_DATASET, cfg, -1, 0);
    expect(svg).toContain('class="cs-threshold"');
    expect(svg).toContain("&lt;Goal &quot;2026&quot;&gt;: 200 kWh");
    expect(svg).not.toContain('<Goal "2026">');

    const summary = computeTrendSummary(SAMPLE_POINTS, 0, "kWh", "source", 200, "Goal");
    const bundle = buildMultiSeriesHtmlBundle(MULTI_DATASET, cfg, summary);
    expect(bundle).toContain("@page { margin: 1in; }");
    expect(bundle).toContain("Atkinson Hyperlegible");
    expect(bundle).toContain('<a class="cs-skip" href="#data-table">');
    expect(bundle).toContain("<main>");
    expect(bundle).toContain("@media (forced-colors: active)");
    expect(bundle.replaceAll("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:\/\//);

    const projectJson = JSON.parse(buildProjectJson(createDefaultState("water-quality"))) as {
      app: string;
      version: string;
    };
    expect(projectJson.app).toBe("ChartSense");
    expect(projectJson.version).toBe("1.0.0");
  });
});
