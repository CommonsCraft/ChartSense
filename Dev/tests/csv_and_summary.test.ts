// @module: chartsense.tests.csvAndSummary
// @purpose: Vitest unit tests for RFC 4180 CSV/TSV parsing, 5,000-row cap, and deterministic trend summary.
// @depends-on: vitest, chartsense.core.csvParser, chartsense.features.chart.trendSummary
// @exports: none

import { describe, expect, it } from "vitest";
import { extractSeriesPoints, MAX_ROWS, parseDelimitedText } from "../src/core/csvParser";
import { computeTrendSummary } from "../src/features/chart/trendSummary";

describe("CSV/TSV parser and trend summary", () => {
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
});
