// @module: chartsense.core.seriesTransform
// @purpose: Multi-series column normalization, row sorting, aligned point extraction, and series reordering helpers.
// @depends-on: chartsense.core.types, chartsense.core.csvParser, chartsense.core.palette
// @exports: MAX_SERIES, normalizeSeriesCols, reorderSeriesList, extractMultiSeries

import { parseNumericValue } from "./csvParser";
import { OKABE_ITO_PALETTE } from "./palette";
import type { ChartConfig, DataPoint, MultiSeriesDataset, ParsedTable, SeriesData } from "./types";

export const MAX_SERIES = OKABE_ITO_PALETTE.length;

export function normalizeSeriesCols(
  headersLen: number,
  xCol: number,
  yCol: number,
  extraYCols: readonly number[]
): number[] {
  if (headersLen <= 0) return [];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const col of [yCol, ...extraYCols]) {
    if (!Number.isInteger(col) || col < 0 || col >= headersLen) continue;
    if (col === xCol || seen.has(col)) continue;
    seen.add(col);
    result.push(col);
    if (result.length >= MAX_SERIES) break;
  }
  if (result.length === 0) {
    const fallback = headersLen > 1 && xCol === 0 ? 1 : 0;
    if (fallback < headersLen) result.push(fallback);
  }
  return result;
}

export function reorderSeriesList(cols: readonly number[], index: number, delta: -1 | 1): number[] {
  const nextIdx = index + delta;
  if (index < 0 || index >= cols.length || nextIdx < 0 || nextIdx >= cols.length) {
    return [...cols];
  }
  const copy = [...cols];
  const current = copy[index]!;
  copy[index] = copy[nextIdx]!;
  copy[nextIdx] = current;
  return copy;
}

interface AlignedRow {
  sourceIndex: number;
  label: string;
  xNumeric: number | null;
  primaryValue: number;
  rawRow: string[];
  values: (number | null)[];
}

export function extractMultiSeries(table: ParsedTable, config: ChartConfig): MultiSeriesDataset {
  const activeCols = normalizeSeriesCols(
    table.headers.length,
    config.xCol,
    config.yCol,
    config.extraYCols
  );
  if (activeCols.length === 0 || table.rows.length === 0) {
    return { categories: [], series: [], missingCount: 0 };
  }

  const primaryCol = activeCols[0]!;
  const aligned: AlignedRow[] = [];
  let missingCount = 0;

  for (const row of table.rows) {
    const primaryVal = parseNumericValue(row[primaryCol] ?? "");
    if (primaryVal === null) {
      missingCount += 1;
      continue;
    }
    const rawLabel = row[config.xCol]?.trim() ?? "";
    const label = rawLabel || `Row ${aligned.length + 1}`;
    aligned.push({
      sourceIndex: aligned.length,
      label,
      xNumeric: parseNumericValue(rawLabel),
      primaryValue: primaryVal,
      rawRow: row,
      values: activeCols.map((col) => parseNumericValue(row[col] ?? ""))
    });
  }

  if (config.sortMode === "label-asc") {
    aligned.sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
  } else if (config.sortMode === "label-desc") {
    aligned.sort((a, b) => b.label.localeCompare(a.label, "en", { numeric: true }));
  } else if (config.sortMode === "value-asc") {
    aligned.sort((a, b) => a.primaryValue - b.primaryValue);
  } else if (config.sortMode === "value-desc") {
    aligned.sort((a, b) => b.primaryValue - a.primaryValue);
  }

  const categories = aligned.map((r) => r.label);
  const series: SeriesData[] = activeCols.map((colIndex, sIdx) => {
    const points: DataPoint[] = [];
    for (let rIdx = 0; rIdx < aligned.length; rIdx += 1) {
      const row = aligned[rIdx]!;
      const val = row.values[sIdx];
      if (val === null || val === undefined) continue;
      points.push({
        index: rIdx,
        sourceIndex: row.sourceIndex,
        label: row.label,
        xNumeric: row.xNumeric,
        value: val,
        rawRow: row.rawRow
      });
    }
    return {
      colIndex,
      name: table.headers[colIndex]?.trim() || `Series ${sIdx + 1}`,
      swatchIndex: (Math.abs(Math.trunc(config.paletteIndex)) + sIdx) % MAX_SERIES,
      points
    };
  });

  return { categories, series, missingCount };
}
