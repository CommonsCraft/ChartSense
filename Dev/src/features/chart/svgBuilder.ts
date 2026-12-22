// @module: chartsense.features.chart.svgBuilder
// @purpose: Generates themed, accessible single- and multi-series Bar, Line, and Scatter SVGs with pattern/marker/dash redundancy.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage, chartsense.features.chart.axisScale, chartsense.features.chart.trendSummary, chartsense.features.chart.svgPrimitives
// @exports: PLOT_X_INSET, buildMultiSeriesChartSvg, buildChartSvg

import { getChartTheme, getThemeSwatch } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type { ChartConfig, DataPoint, MultiSeriesDataset } from "../../core/types";
import { computeNiceAxis } from "./axisScale";
import { buildThemePatternDefs, renderLegendRow, renderMarker } from "./svgPrimitives";
import { formatCompactNumber } from "./trendSummary";

const W = 760;
const H = 432;
const PAD_L = 76;
const PAD_R = 28;
const PAD_B = 72;
export const PLOT_X_INSET = 16;

function computeRawRange(dataset: MultiSeriesDataset): { rawMin: number; rawMax: number } {
  const allVals: number[] = [];
  for (const s of dataset.series) {
    for (const p of s.points) allVals.push(p.value);
  }
  return {
    rawMin: Math.min(...allVals),
    rawMax: Math.max(...allVals)
  };
}

export function buildMultiSeriesChartSvg(
  dataset: MultiSeriesDataset,
  config: ChartConfig,
  activePointIndex = -1,
  activeSeriesIndex = 0
): string {
  const theme = getChartTheme(config.theme);
  const safeTitle = escapeHtml(config.title.trim() || "Untitled Chart");
  const safeDesc = escapeHtml(config.altSummary.trim() || "Accessible data chart.");
  const hasAnyPoint = dataset.series.some((s) => s.points.length > 0);

  if (!hasAnyPoint || dataset.categories.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 ${W} ${H}">
  <title id="cs-title">${safeTitle}</title>
  <desc id="cs-desc">${safeDesc}</desc>
  <rect width="${W}" height="${H}" fill="${theme.bg}" />
  <text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" fill="${theme.muted}">Load CSV or TSV rows with a numeric column to render a chart.</text>
</svg>`;
  }

  const isMulti = dataset.series.length > 1;
  const padT = isMulti ? 92 : 66;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - padT - PAD_B;
  const catCount = dataset.categories.length;
  const { rawMin, rawMax } = computeRawRange(dataset);
  const axis = computeNiceAxis(rawMin, rawMax, config.chartType === "bar", config.thresholdValue);
  const { minY, maxY } = axis;
  const yToPx = (v: number): number => padT + plotH - ((v - minY) / (maxY - minY)) * plotH;

  const isNumericScatter =
    config.chartType === "scatter" &&
    dataset.series.every((s) => s.points.every((p) => p.xNumeric !== null));
  const xNums = isNumericScatter
    ? dataset.series.flatMap((s) => s.points.map((p) => p.xNumeric!))
    : [];
  const minX = isNumericScatter ? Math.min(...xNums) : 0;
  const maxX = isNumericScatter ? Math.max(...xNums) : Math.max(1, catCount - 1);
  const safeMaxX = maxX === minX ? minX + 1 : maxX;
  const innerW = Math.max(40, plotW - PLOT_X_INSET * 2);

  const catCenterX = (catIdx: number, xNumeric: number | null): number => {
    if (config.chartType === "bar") {
      const step = plotW / catCount;
      return PAD_L + step * catIdx + step / 2;
    }
    if (isNumericScatter && xNumeric !== null) {
      return PAD_L + PLOT_X_INSET + ((xNumeric - minX) / (safeMaxX - minX)) * innerW;
    }
    if (catCount === 1) return PAD_L + plotW / 2;
    return PAD_L + PLOT_X_INSET + (catIdx / (catCount - 1)) * innerW;
  };

  const gridLines: string[] = [];
  for (const val of axis.ticks) {
    const py = yToPx(val);
    gridLines.push(
      `<line x1="${PAD_L}" y1="${py.toFixed(1)}" x2="${W - PAD_R}" y2="${py.toFixed(1)}" stroke="${theme.grid}" stroke-width="1" />`,
      `<text x="${PAD_L - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" fill="${theme.muted}">${escapeHtml(formatCompactNumber(val))}</text>`
    );
  }

  const labelStep = Math.max(1, Math.ceil(catCount / 10));
  const xLabels: string[] = [];
  dataset.categories.forEach((lbl, idx) => {
    if (idx % labelStep !== 0 && idx !== catCount - 1) return;
    const xNum = dataset.series[0]?.points.find((p) => p.index === idx)?.xNumeric ?? null;
    const cx = catCenterX(idx, xNum);
    const shortLbl = lbl.length > 12 ? `${lbl.slice(0, 11)}…` : lbl;
    xLabels.push(
      `<text x="${cx.toFixed(1)}" y="${H - PAD_B + 20}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" fill="${theme.ink}">${escapeHtml(shortLbl)}</text>`
    );
  });

  const seriesLayers: string[] = [];
  const barStep = plotW / catCount;
  const groupW = Math.min(64, barStep * 0.78);
  const gap = isMulti ? 3 : 0;
  const barW = Math.max(6, (groupW - gap * (dataset.series.length - 1)) / dataset.series.length);
  const zeroY = yToPx(Math.max(minY, Math.min(maxY, 0)));

  dataset.series.forEach((s, sIdx) => {
    const swatch = getThemeSwatch(theme, s.swatchIndex);
    const dash = theme.strokeDashes[sIdx % theme.strokeDashes.length] ?? "";
    const linePts: string[] = [];
    const marks: string[] = [];

    for (const pt of s.points) {
      const active = pt.index === activePointIndex && sIdx === activeSeriesIndex;
      const aria = `${s.name} · ${pt.label}: ${pt.value}${config.yUnit.trim() ? ` ${config.yUnit.trim()}` : ""}`;
      if (config.chartType === "bar") {
        const slotLeft = catCenterX(pt.index, null) - groupW / 2;
        const bx = slotLeft + sIdx * (barW + gap);
        const cy = yToPx(pt.value);
        const topY = Math.min(cy, zeroY);
        const barH = Math.max(3, Math.abs(zeroY - cy));
        const stroke = active ? theme.focusRing : swatch.darkStroke;
        const sw = active ? 3 : 1.5;
        marks.push(
          `<rect class="cs-point" data-series-index="${sIdx}" data-point-index="${pt.index}" x="${bx.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="2.5" fill="url(#pat-s${sIdx})" stroke="${stroke}" stroke-width="${sw}" aria-label="${escapeHtml(aria)}" />`
        );
      } else {
        const cx = catCenterX(pt.index, pt.xNumeric);
        const cy = yToPx(pt.value);
        linePts.push(`${cx.toFixed(1)},${cy.toFixed(1)}`);
        marks.push(
          renderMarker(
            swatch.marker,
            cx,
            cy,
            active ? 7 : 5.5,
            swatch.hex,
            theme.markerOutline,
            theme.focusRing,
            active,
            sIdx,
            pt.index,
            aria
          )
        );
      }
    }

    if (config.chartType === "line" && linePts.length > 1) {
      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
      seriesLayers.push(
        `<polyline fill="none" stroke="${swatch.hex}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"${dashAttr} points="${linePts.join(" ")}" />`
      );
    }
    seriesLayers.push(...marks);
  });

  const primarySwatch = getThemeSwatch(theme, dataset.series[0]!.swatchIndex);
  const subtitle = isMulti
    ? `${theme.name} · ${dataset.series.length} series · ${config.chartType.toUpperCase()}`
    : `${theme.name} · ${primarySwatch.name} · ${config.chartType.toUpperCase()}`;
  const xUnitTxt = escapeHtml(config.xUnit.trim() || "Category");
  const yUnitTxt = escapeHtml(config.yUnit.trim() || "Value");

  let thresholdLayer = "";
  if (typeof config.thresholdValue === "number" && Number.isFinite(config.thresholdValue)) {
    const ty = yToPx(config.thresholdValue);
    const unitSuffix = config.yUnit.trim() ? ` ${config.yUnit.trim()}` : "";
    const labelBase = config.thresholdLabel.trim() || "Target";
    const fullText = `${labelBase}: ${formatCompactNumber(config.thresholdValue)}${unitSuffix}`;
    const pillW = Math.min(260, Math.max(88, fullText.length * 6.8 + 16));
    const pillX = W - PAD_R - pillW - 4;
    const pillAbove = ty >= padT + 26;
    const pillY = pillAbove ? ty - 23 : ty + 5;
    const textY = pillY + 13;
    thresholdLayer = [
      `<g class="cs-threshold" aria-label="${escapeHtml(fullText)}">`,
      `    <line x1="${PAD_L}" y1="${ty.toFixed(1)}" x2="${W - PAD_R}" y2="${ty.toFixed(1)}" stroke="${theme.threshold}" stroke-width="2.2" stroke-dasharray="10 4 2 4" />`,
      `    <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="19" rx="4" fill="${theme.bg}" fill-opacity="0.92" stroke="${theme.threshold}" stroke-width="1" />`,
      `    <text x="${(pillX + pillW - 8).toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="end" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="${theme.threshold}">${escapeHtml(fullText)}</text>`,
      `  </g>`
    ].join("\n");
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 ${W} ${H}">`,
    `  <title id="cs-title">${safeTitle}</title>`,
    `  <desc id="cs-desc">${safeDesc}</desc>`,
    `  ${buildThemePatternDefs(theme, dataset.series, config.paletteIndex)}`,
    `  <rect width="${W}" height="${H}" fill="${theme.bg}" />`,
    `  <text x="${PAD_L}" y="28" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="${theme.ink}">${safeTitle}</text>`,
    `  <text x="${PAD_L}" y="46" font-family="system-ui, sans-serif" font-size="12" fill="${theme.muted}">${escapeHtml(subtitle)}</text>`,
    `  ${renderLegendRow(dataset.series, theme, config.chartType, PAD_L, 70)}`,
    `  ${gridLines.join("\n  ")}`,
    `  <line x1="${PAD_L}" y1="${padT}" x2="${PAD_L}" y2="${H - PAD_B}" stroke="${theme.axis}" stroke-width="1.5" />`,
    `  <line x1="${PAD_L}" y1="${H - PAD_B}" x2="${W - PAD_R}" y2="${H - PAD_B}" stroke="${theme.axis}" stroke-width="1.5" />`,
    `  ${seriesLayers.join("\n  ")}`,
    thresholdLayer ? `  ${thresholdLayer}` : "",
    `  ${xLabels.join("\n  ")}`,
    `  <text x="${(PAD_L + (W - PAD_R)) / 2}" y="${H - 16}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="600" fill="${theme.ink}">${xUnitTxt}</text>`,
    `  <text x="18" y="${padT + plotH / 2}" transform="rotate(-90 18 ${padT + plotH / 2})" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="600" fill="${theme.ink}">${yUnitTxt}</text>`,
    `</svg>`
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildChartSvg(
  points: readonly DataPoint[],
  config: ChartConfig,
  activeIndex = -1
): string {
  const dataset: MultiSeriesDataset = {
    categories: points.map((p) => p.label),
    series:
      points.length > 0
        ? [
            {
              colIndex: config.yCol,
              name: config.yUnit.trim() || "Series 1",
              swatchIndex: config.paletteIndex,
              points: [...points]
            }
          ]
        : [],
    missingCount: 0
  };
  return buildMultiSeriesChartSvg(dataset, config, activeIndex, 0);
}
