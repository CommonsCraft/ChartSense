// @module: chartsense.core.csvParser
// @purpose: Zero-dependency RFC 4180 CSV/TSV parser with 5,000-row cap, numeric column detection, and point extraction.
// @depends-on: chartsense.core.types
// @exports: MAX_ROWS, detectDelimiter, parseDelimitedText, parseNumericValue, extractSeriesPoints

import type { DataPoint, ParsedTable } from "./types";

export const MAX_ROWS = 5000;

export function detectDelimiter(text: string): "," | "\t" {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  let tabs = 0;
  let commas = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === "\t") tabs += 1;
      if (ch === ",") commas += 1;
    }
  }
  return tabs > commas ? "\t" : ",";
}

export function parseNumericValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[$,%\s]/g, "").replace(/,(?=\d{3}(?:\D|$))/g, "");
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function splitDelimitedRows(rawText: string, delimiter: "," | "\t"): string[][] {
  const normalized = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"' && normalized[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && normalized[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parseDelimitedText(rawText: string, maxRows = MAX_ROWS): ParsedTable {
  const delimiter = detectDelimiter(rawText);
  const allRows = splitDelimitedRows(rawText, delimiter);
  if (allRows.length === 0) {
    return {
      delimiter,
      headers: [],
      rows: [],
      numericColumns: [],
      truncated: false,
      totalParsedRows: 0
    };
  }
  const rawHeaders = allRows[0]!;
  const colCount = Math.max(
    rawHeaders.length,
    ...allRows.slice(1, maxRows + 1).map((r) => r.length)
  );
  const headers = Array.from({ length: colCount }, (_, idx) => {
    const h = rawHeaders[idx]?.trim();
    return h && h.length > 0 ? h : `Column ${idx + 1}`;
  });
  const body = allRows.slice(1);
  const truncated = body.length > maxRows;
  const rows = body
    .slice(0, maxRows)
    .map((r) => Array.from({ length: colCount }, (_, idx) => r[idx] ?? ""));

  const numericColumns: number[] = [];
  for (let col = 0; col < colCount; col += 1) {
    let validCount = 0;
    for (const r of rows) {
      if (parseNumericValue(r[col] ?? "") !== null) validCount += 1;
    }
    if (rows.length > 0 && validCount >= Math.max(1, Math.floor(rows.length * 0.4))) {
      numericColumns.push(col);
    }
  }

  return {
    delimiter,
    headers,
    rows,
    numericColumns,
    truncated,
    totalParsedRows: body.length
  };
}

export function extractSeriesPoints(
  table: ParsedTable,
  xCol: number,
  yCol: number
): { points: DataPoint[]; missingCount: number } {
  const points: DataPoint[] = [];
  let missingCount = 0;
  for (let idx = 0; idx < table.rows.length; idx += 1) {
    const row = table.rows[idx]!;
    const val = parseNumericValue(row[yCol] ?? "");
    if (val === null) {
      missingCount += 1;
      continue;
    }
    const labelRaw = row[xCol]?.trim() ?? "";
    const label = labelRaw || `Row ${points.length + 1}`;
    points.push({
      index: points.length,
      label,
      xNumeric: parseNumericValue(labelRaw),
      value: val,
      rawRow: row
    });
  }
  return { points, missingCount };
}
