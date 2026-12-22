// @module: chartsense.core.types
// @purpose: Domain schemas and configuration interfaces for ChartSense tables, multi-series charts, themes, audio sonification, and WCAG checks.
// @depends-on: none
// @exports: ChartType, ScaleMode, ChartThemeId, SortMode, ParsedTable, DataPoint, SeriesData, MultiSeriesDataset, ChartConfig, SonifyConfig, ChartState, TrendSummary, WcagCheckItem

export type ChartType = "bar" | "line" | "scatter";

export type ScaleMode = "linear" | "log";

export type ChartThemeId = "light" | "dark-hc" | "print-mono";

export type SortMode = "source" | "label-asc" | "label-desc" | "value-asc" | "value-desc";

export interface ParsedTable {
  delimiter: "," | "\t";
  headers: string[];
  rows: string[][];
  numericColumns: number[];
  truncated: boolean;
  totalParsedRows: number;
}

export interface DataPoint {
  index: number;
  sourceIndex?: number;
  label: string;
  xNumeric: number | null;
  value: number;
  rawRow: string[];
}

export interface SeriesData {
  colIndex: number;
  name: string;
  swatchIndex: number;
  points: DataPoint[];
}

export interface MultiSeriesDataset {
  categories: string[];
  series: SeriesData[];
  missingCount: number;
}

export interface ChartConfig {
  chartType: ChartType;
  xCol: number;
  yCol: number;
  extraYCols: number[];
  title: string;
  altSummary: string;
  xUnit: string;
  yUnit: string;
  paletteIndex: number;
  theme: ChartThemeId;
  sortMode: SortMode;
  thresholdValue: number | null;
  thresholdLabel: string;
}

export interface SonifyConfig {
  scaleMode: ScaleMode;
  minHz: number;
  maxHz: number;
  stepMs: number;
}

export interface ChartState {
  sampleId: string;
  rawCsv: string;
  config: ChartConfig;
  sonify: SonifyConfig;
}

export interface TrendSummary {
  count: number;
  missingCount: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  direction: "rising" | "falling" | "steady" | "empty";
  sentence: string;
}

export interface WcagCheckItem {
  id: string;
  criterion: string;
  label: string;
  passed: boolean;
  detail: string;
}
