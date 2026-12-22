// @module: chartsense.tests.csvAndSummary
// @purpose: Vitest unit tests for RFC 4180 CSV/TSV parsing, 5,000-row cap, multi-series extraction, sorting, reordering, and trend summary.
// @depends-on: vitest, chartsense.core.csvParser, chartsense.core.seriesTransform, chartsense.features.chart.trendSummary
// @exports: none

import { describe, expect, it } from "vitest";
import { extractSeriesPoints, MAX_ROWS, parseDelimitedText } from "../src/core/csvParser";
import {
  extractMultiSeries,
  normalizeSeriesCols,
  reorderSeriesList
} from "../src/core/seriesTransform";
import type { ChartConfig } from "../src/core/types";
import { computeTrendSummary } from "../src/features/chart/trendSummary";

const MULTI_CONFIG: ChartConfig = {
  chartType: "bar",
  xCol: 0,
  yCol: 1,
  extraYCols: [2, 3],
  title: "Format Comparison",
  altSummary: "Comparing print, audio, and kits across months.",
  xUnit: "Month",
  yUnit: "Items",
  paletteIndex: 0,
  theme: "light",
  sortMode: "source",
  thresholdValue: null,
  thresholdLabel: ""
};

describe("CSV/TSV parser, multi-series transforms, and trend summary", () => {
  it("parses quoted commas, escaped quotes, CRLF, and currency values", () => {
    const raw =
      'Name,Amount\r\n"Ward 1, North","$1,250"\r\n"Library ""Main""","$2,100"\r\nEmpty,N/A\r\n';
    const table = parseDelimitedText(raw);
    expect(table.delimiter).toBe(",");
    expect(table.headers).toEqual(["Name", "Amount"]);
    const { points, missingCount } = extractSeriesPoints(table, 0, 1);
    expect(missingCount).toBe(1);
    expect(points.map((p) => [p.label, p.value])).toEqual([
      ["Ward 1, North", 1250],
      ['Library "Main"', 2100]
    ]);
  });

  it("detects TSV delimiter and enforces 5,000-row truncation cap", () => {
    const lines = ["Step\tCount"];
    for (let i = 1; i <= MAX_ROWS + 25; i += 1) {
      lines.push(`Row ${i}\t${i}`);
    }
    const table = parseDelimitedText(lines.join("\n"));
    expect(table.delimiter).toBe("\t");
    expect(table.truncated).toBe(true);
    expect(table.rows.length).toBe(MAX_ROWS);
    expect(table.totalParsedRows).toBe(MAX_ROWS + 25);
  });

  it("computes min, max, mean, median, and rising trend summary", () => {
    const table = parseDelimitedText("Month,Checkouts\nJan,100\nFeb,150\nMar,200\nApr,350");
    const { points, missingCount } = extractSeriesPoints(table, 0, 1);
    const summary = computeTrendSummary(points, missingCount, "Checkouts");
    expect(summary.count).toBe(4);
    expect(summary.min).toBe(100);
    expect(summary.max).toBe(350);
    expect(summary.mean).toBe(200);
    expect(summary.median).toBe(175);
    expect(summary.direction).toBe("rising");
    expect(summary.sentence).toContain("4 data points (rising overall)");
  });

  it("deduplicates, caps at 5 series, and reorders series cleanly", () => {
    expect(normalizeSeriesCols(8, 0, 1, [0, 1, 2, 3, 4, 5, 6])).toEqual([1, 2, 3, 4, 5]);
    expect(reorderSeriesList([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(reorderSeriesList([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it("extracts aligned multi-series rows and sorts across all modes", () => {
    const csv = "Month,Print,Audio,Kits\nMar,200,60,30\nJan,100,40,20\nFeb,350,90,50";
    const table = parseDelimitedText(csv);

    const byLabelAsc = extractMultiSeries(table, { ...MULTI_CONFIG, sortMode: "label-asc" });
    expect(byLabelAsc.categories).toEqual(["Feb", "Jan", "Mar"]);
    expect(byLabelAsc.series[1]?.points.map((p) => p.value)).toEqual([90, 40, 60]);

    const byValueDesc = extractMultiSeries(table, { ...MULTI_CONFIG, sortMode: "value-desc" });
    expect(byValueDesc.categories).toEqual(["Feb", "Mar", "Jan"]);
    expect(byValueDesc.series[2]?.points.map((p) => p.value)).toEqual([50, 30, 20]);

    const byLabelDesc = extractMultiSeries(table, { ...MULTI_CONFIG, sortMode: "label-desc" });
    expect(byLabelDesc.categories).toEqual(["Mar", "Jan", "Feb"]);

    const byValueAsc = extractMultiSeries(table, { ...MULTI_CONFIG, sortMode: "value-asc" });
    expect(byValueAsc.categories).toEqual(["Jan", "Mar", "Feb"]);
  });

  it("keeps trend direction invariant across every display sort mode and reports threshold counts", () => {
    const csv =
      "Month,Print Books,Audio\nJan,980,410\nFeb,1040,460\nMar,1190,520\nApr,1280,585\nMay,1395,640\nJun,1580,730";
    const table = parseDelimitedText(csv);
    const modes = ["source", "label-asc", "label-desc", "value-asc", "value-desc"] as const;

    for (const sortMode of modes) {
      const ds = extractMultiSeries(table, { ...MULTI_CONFIG, sortMode });
      const summary = computeTrendSummary(
        ds.series[0]!.points,
        ds.missingCount,
        "Items",
        sortMode,
        1200,
        "Branch Goal"
      );
      expect(summary.direction).toBe("rising");
      expect(summary.min).toBe(980);
      expect(summary.max).toBe(1580);
      expect(summary.mean).toBeCloseTo(1244.1667, 2);
      expect(summary.median).toBe(1235);
      expect(summary.sentence).toContain("3 of 6 meet or exceed Branch Goal (1,200 Items).");
      if (sortMode === "value-desc") {
        expect(summary.sentence).toContain(
          "rising overall in source order; displayed sorted by Primary Value High → Low"
        );
      }
    }
  });
});
