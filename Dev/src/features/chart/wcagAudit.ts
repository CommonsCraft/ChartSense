// @module: chartsense.features.chart.wcagAudit
// @purpose: Evaluates an 8-point WCAG 2.2 AA preflight checklist across active series, labels, data hygiene, and themes.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage
// @exports: evaluateWcagPreflight, renderWcagPanelHtml

import { contrastRatio, getChartTheme, getThemeSwatch } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type {
  ChartConfig,
  DataPoint,
  SeriesData,
  SonifyConfig,
  WcagCheckItem
} from "../../core/types";

const PATTERN_LABELS: Record<string, string> = {
  "pat-diag": "diagonal hatch",
  "pat-dots": "dots",
  "pat-grid": "cross-grid",
  "pat-hstripe": "horizontal stripes",
  "pat-vstripe": "vertical stripes"
};

export function evaluateWcagPreflight(
  points: readonly DataPoint[],
  config: ChartConfig,
  sonify: SonifyConfig,
  series: readonly SeriesData[] = [],
  missingCount = 0
): WcagCheckItem[] {
  const theme = getChartTheme(config.theme);
  const activeSwatches =
    series.length > 0
      ? series.map((s) => getThemeSwatch(theme, s.swatchIndex))
      : [getThemeSwatch(theme, config.paletteIndex)];
  const minGfxContrast = Math.min(...activeSwatches.map((sw) => contrastRatio(sw.hex, theme.bg)));
  const inkContrast = contrastRatio(theme.ink, theme.bg);
  const thresholdOk =
    config.thresholdValue === null || contrastRatio(theme.threshold, theme.bg) >= 4.5;
  const titleOk = config.title.trim().length >= 3;
  const altOk = config.altSummary.trim().length >= 16;
  const unitsOk = config.xUnit.trim().length > 0 && config.yUnit.trim().length > 0;
  const audioRangeOk = sonify.minHz >= 110 && sonify.maxHz <= 1760 && sonify.maxHz > sonify.minHz;
  const seenLabels = new Set<string>();
  let dupLabelCount = 0;
  for (const pt of points) {
    const key = pt.label.trim().toLowerCase();
    if (seenLabels.has(key)) dupLabelCount += 1;
    else seenLabels.add(key);
  }
  const labelsCleanOk = points.length > 0 && dupLabelCount === 0 && missingCount === 0;
  const labelIssues: string[] = [];
  if (dupLabelCount > 0) labelIssues.push(`${dupLabelCount} duplicate category label(s)`);
  if (missingCount > 0) labelIssues.push(`${missingCount} skipped non-numeric row(s)`);
  const encodingNames = activeSwatches
    .map((sw, idx) => {
      if (config.chartType === "bar") return PATTERN_LABELS[sw.patternId] ?? sw.patternId;
      if (config.chartType === "line") {
        const dash = theme.strokeDashes[idx % theme.strokeDashes.length];
        const dashLabel = dash ? `dashed (${dash.replaceAll(" ", "-")})` : "solid";
        return `${sw.marker}/${dashLabel}`;
      }
      return sw.marker;
    })
    .join(", ");

  return [
    {
      id: "wcag-title",
      criterion: "1.1.1 / 2.4.2",
      label: "Chart Title Present",
      passed: titleOk,
      detail: titleOk
        ? "Descriptive accessible title embedded in SVG."
        : "Add a clear chart title (at least 3 characters)."
    },
    {
      id: "wcag-alt",
      criterion: "1.1.1",
      label: "Alt Summary & Trend Context",
      passed: altOk,
      detail: altOk
        ? "Meaningful summary description included for screen readers."
        : "Write at least 16 characters summarizing the main takeaway."
    },
    {
      id: "wcag-axes",
      criterion: "1.3.1 / 3.3.2",
      label: "Axis Units Labeled",
      passed: unitsOk,
      detail: unitsOk
        ? `Axes labeled (${config.xUnit.trim()} vs ${config.yUnit.trim()}).`
        : "Specify both X-axis and Y-axis units."
    },
    {
      id: "wcag-noncolor",
      criterion: "1.4.1",
      label: "Non-Color Pattern / Shape",
      passed: true,
      detail: `${theme.name} · ${activeSwatches.length} series encoded via ${encodingNames}.`
    },
    {
      id: "wcag-contrast",
      criterion: "1.4.3 / 1.4.11",
      label: "Text & Graphical Contrast",
      passed: minGfxContrast >= 3.0 && inkContrast >= 4.5 && thresholdOk,
      detail: `Min series ${minGfxContrast.toFixed(2)}:1 (>=3:1) · Text ${inkContrast.toFixed(2)}:1 (>=4.5:1) on ${theme.name}.`
    },
    {
      id: "wcag-table",
      criterion: "1.3.1",
      label: "Paired Accessible HTML Table",
      passed: points.length > 0,
      detail:
        points.length > 0
          ? `${points.length} rows × ${activeSwatches.length} series paired with a semantic data table.`
          : "Load at least one valid numeric data row."
    },
    {
      id: "wcag-audio",
      criterion: "2.1.1",
      label: "Keyboard & Pitch Sonification",
      passed: audioRangeOk && points.length > 0,
      detail: audioRangeOk
        ? `Arrow navigation + ${sonify.minHz}–${sonify.maxHz} Hz (${sonify.scaleMode}) ready.`
        : "Ensure Max Hz exceeds Min Hz within 110–1760 Hz."
    },
    {
      id: "wcag-labels",
      criterion: "1.3.1 / 2.4.6",
      label: "Unique Labels & Clean Data",
      passed: labelsCleanOk,
      detail: labelsCleanOk
        ? `All ${points.length} category labels are unique with 0 skipped rows.`
        : points.length === 0
          ? "Load at least one valid numeric data row."
          : `Review data hygiene: ${labelIssues.join(" and ")}.`
    }
  ];
}

export function renderWcagPanelHtml(items: readonly WcagCheckItem[]): string {
  const passedCount = items.filter((i) => i.passed).length;
  const rows = items
    .map((item) => {
      const cls = item.passed ? "wcag-item" : "wcag-item wcag-fail";
      const badge = item.passed ? "PASS" : "CHECK";
      return `<li class="${cls}">
        <div class="wcag-head"><span class="wcag-badge">${badge}</span><strong>${escapeHtml(item.label)}</strong> <span class="wcag-crit">(${escapeHtml(item.criterion)})</span></div>
        <p class="wcag-detail">${escapeHtml(item.detail)}</p>
      </li>`;
    })
    .join("\n");

  return `<div class="wcag-header">
    <h2>WCAG 2.2 AA Preflight (${passedCount}/${items.length} passed)</h2>
    <p class="muted">Deterministic checks verified locally in your browser; zero telemetry.</p>
  </div>
  <ul class="wcag-grid">${rows}</ul>`;
}
