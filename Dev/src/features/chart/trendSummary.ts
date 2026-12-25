// @module: chartsense.features.chart.trendSummary
// @purpose: Computes deterministic summary statistics and a plain-English trend sentence for a data series.
// @depends-on: chartsense.core.types
// @exports: computeTrendSummary, formatCompactNumber

import type { DataPoint, SortMode, TrendSummary } from "../../core/types";

const SORT_LABELS: Record<SortMode, string> = {
  source: "Source Order",
  "label-asc": "Label A → Z",
  "label-desc": "Label Z → A",
  "value-asc": "Primary Value Low → High",
  "value-desc": "Primary Value High → Low"
};

export function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const rounded = Math.abs(val) >= 100 ? Math.round(val * 10) / 10 : Math.round(val * 100) / 100;
  return rounded.toLocaleString("en-US");
}

export function computeTrendSummary(
  points: readonly DataPoint[],
  missingCount: number,
  yUnit: string,
  sortMode: SortMode = "source",
  thresholdValue: number | null = null,
  thresholdLabel = ""
): TrendSummary {
  if (points.length === 0) {
    return {
      count: 0,
      missingCount,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      direction: "empty",
      sentence: "No valid numeric points found in the selected Y column."
    };
  }

  const values = points.map((p) => p.value);
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0]!;
  const max = sorted[sorted.length - 1]!;
  const sum = values.reduce((acc, n) => acc + n, 0);
  const mean = sum / values.length;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;

  const sourceOrdered = [...points].sort(
    (a, b) => (a.sourceIndex ?? a.index) - (b.sourceIndex ?? b.index)
  );
  const first = sourceOrdered[0]!.value;
  const last = sourceOrdered[sourceOrdered.length - 1]!.value;
  const span = Math.max(Math.abs(max - min), 1e-9);
  const delta = last - first;
  let direction: TrendSummary["direction"] = "steady";
  if (delta > span * 0.08) direction = "rising";
  else if (delta < -span * 0.08) direction = "falling";

  const minPt = points.reduce((best, cur) => (cur.value < best.value ? cur : best), points[0]!);
  const maxPt = points.reduce((best, cur) => (cur.value > best.value ? cur : best), points[0]!);
  const trimmedUnit = yUnit.trim();
  const unit = trimmedUnit === "%" ? "%" : trimmedUnit ? ` ${trimmedUnit}` : "";
  const dirPhrase =
    sortMode === "source"
      ? `${direction} overall`
      : `${direction} overall in source order; displayed sorted by ${SORT_LABELS[sortMode]}`;

  let thresholdNote = "";
  if (typeof thresholdValue === "number" && Number.isFinite(thresholdValue)) {
    const aboveCount = points.filter((p) => p.value >= thresholdValue).length;
    const labelText = thresholdLabel.trim() || "target";
    const verb = aboveCount === 1 ? "meets or exceeds" : "meet or exceed";
    thresholdNote = ` ${aboveCount} of ${points.length} ${verb} ${labelText} (${formatCompactNumber(thresholdValue)}${unit}).`;
  }

  const missingNote = missingCount > 0 ? ` (${missingCount} non-numeric rows skipped)` : "";
  const sentence =
    `${points.length} data points (${dirPhrase}): low of ${formatCompactNumber(min)}${unit} at "${minPt.label}", ` +
    `high of ${formatCompactNumber(max)}${unit} at "${maxPt.label}", ` +
    `mean ${formatCompactNumber(mean)}${unit}, median ${formatCompactNumber(median)}${unit}${missingNote}.${thresholdNote}`;

  return {
    count: points.length,
    missingCount,
    min,
    max,
    mean,
    median,
    direction,
    sentence
  };
}
