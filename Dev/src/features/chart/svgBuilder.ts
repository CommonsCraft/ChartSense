// @module: chartsense.features.chart.svgBuilder
// @purpose: Generates accessible Bar, Line, and Scatter SVGs with Okabe-Ito palettes, redundant patterns/markers, and XML escaping.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage, chartsense.features.chart.trendSummary
// @exports: buildChartSvg

import { CHART_BG, CHART_INK, CHART_MUTED, getSwatch } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type { ChartConfig, DataPoint } from "../../core/types";
import { formatCompactNumber } from "./trendSummary";

const W = 760;
const H = 420;
const PAD_L = 76;
const PAD_R = 28;
const PAD_T = 66;
const PAD_B = 74;

function buildPatternDefs(hex: string, darkStroke: string): string {
  return [
    `<defs>`,
    `  <pattern id="pat-diag" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`,
    `    <rect width="10" height="10" fill="${hex}" />`,
    `    <line x1="0" y1="0" x2="0" y2="10" stroke="${darkStroke}" stroke-width="3" />`,
    `  </pattern>`,
    `  <pattern id="pat-dots" width="10" height="10" patternUnits="userSpaceOnUse">`,
    `    <rect width="10" height="10" fill="${hex}" />`,
    `    <circle cx="5" cy="5" r="2.1" fill="#ffffff" fill-opacity="0.72" />`,
    `  </pattern>`,
    `  <pattern id="pat-grid" width="10" height="10" patternUnits="userSpaceOnUse">`,
    `    <rect width="10" height="10" fill="${hex}" />`,
    `    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-opacity="0.55" />`,
    `  </pattern>`,
    `  <pattern id="pat-hstripe" width="8" height="8" patternUnits="userSpaceOnUse">`,
    `    <rect width="8" height="8" fill="${hex}" />`,
    `    <line x1="0" y1="4" x2="8" y2="4" stroke="#ffffff" stroke-width="2" stroke-opacity="0.55" />`,
    `  </pattern>`,
    `  <pattern id="pat-vstripe" width="8" height="8" patternUnits="userSpaceOnUse">`,
    `    <rect width="8" height="8" fill="${hex}" />`,
    `    <line x1="4" y1="0" x2="4" y2="8" stroke="#ffffff" stroke-width="2" stroke-opacity="0.55" />`,
    `  </pattern>`,
    `</defs>`
  ].join("\n");
}

function renderMarker(
  shape: "circle" | "square" | "triangle" | "diamond" | "cross",
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
  active: boolean,
  idx: number,
  ariaLabel: string
): string {
  const sw = active ? 3.2 : 2;
  const ring = active
    ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r + 6}" fill="none" stroke="#111827" stroke-width="2.5" stroke-dasharray="3 2" />`
    : "";
  let glyph = "";
  if (shape === "square") {
    glyph = `<rect x="${(cx - r).toFixed(1)}" y="${(cy - r).toFixed(1)}" width="${r * 2}" height="${r * 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  } else if (shape === "triangle") {
    const p = `${cx.toFixed(1)},${(cy - r - 1).toFixed(1)} ${(cx + r + 1).toFixed(1)},${(cy + r).toFixed(1)} ${(cx - r - 1).toFixed(1)},${(cy + r).toFixed(1)}`;
    glyph = `<polygon points="${p}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  } else if (shape === "diamond") {
    const p = `${cx.toFixed(1)},${(cy - r - 1).toFixed(1)} ${(cx + r + 1).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + r + 1).toFixed(1)} ${(cx - r - 1).toFixed(1)},${cy.toFixed(1)}`;
    glyph = `<polygon points="${p}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  } else if (shape === "cross") {
    const d = `M ${(cx - r).toFixed(1)} ${(cy - r).toFixed(1)} L ${(cx + r).toFixed(1)} ${(cy + r).toFixed(1)} M ${(cx + r).toFixed(1)} ${(cy - r).toFixed(1)} L ${(cx - r).toFixed(1)} ${(cy + r).toFixed(1)}`;
    glyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}" /><path d="${d}" stroke="${fill}" stroke-width="2.5" />`;
  } else {
    glyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  }
  return `<g class="cs-point" data-point-index="${idx}" aria-label="${escapeHtml(ariaLabel)}">${ring}${glyph}</g>`;
}

export function buildChartSvg(
  points: readonly DataPoint[],
  config: ChartConfig,
  activeIndex = -1
): string {
  const safeTitle = escapeHtml(config.title.trim() || "Untitled Chart");
  const safeDesc = escapeHtml(config.altSummary.trim() || "Accessible data chart.");
  const swatch = getSwatch(config.paletteIndex);

  if (points.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 ${W} ${H}">
  <title id="cs-title">${safeTitle}</title>
  <desc id="cs-desc">${safeDesc}</desc>
  <rect width="${W}" height="${H}" fill="${CHART_BG}" />
  <text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" fill="${CHART_MUTED}">Load CSV or TSV rows with a numeric column to render a chart.</text>
</svg>`;
  }

  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const minY = config.chartType === "bar" ? Math.min(0, rawMin) : rawMin;
  const maxY = rawMax === minY ? minY + 1 : rawMax;
  const yToPx = (v: number): number => PAD_T + plotH - ((v - minY) / (maxY - minY)) * plotH;

  const isNumericScatter =
    config.chartType === "scatter" && points.every((p) => p.xNumeric !== null);
  const xNums = isNumericScatter ? points.map((p) => p.xNumeric!) : [];
  const minX = isNumericScatter ? Math.min(...xNums) : 0;
  const maxX = isNumericScatter ? Math.max(...xNums) : Math.max(1, points.length - 1);
  const safeMaxX = maxX === minX ? minX + 1 : maxX;

  const xPos = (pt: DataPoint, idx: number): number => {
    if (config.chartType === "bar") {
      const step = plotW / points.length;
      return PAD_L + step * idx + step / 2;
    }
    if (isNumericScatter) {
      return PAD_L + ((pt.xNumeric! - minX) / (safeMaxX - minX)) * plotW;
    }
    if (points.length === 1) return PAD_L + plotW / 2;
    return PAD_L + (idx / (points.length - 1)) * plotW;
  };

  const gridLines: string[] = [];
  for (let i = 0; i <= 4; i += 1) {
    const frac = i / 4;
    const val = minY + frac * (maxY - minY);
    const py = yToPx(val);
    gridLines.push(
      `<line x1="${PAD_L}" y1="${py.toFixed(1)}" x2="${W - PAD_R}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" />`,
      `<text x="${PAD_L - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" fill="${CHART_MUTED}">${escapeHtml(formatCompactNumber(val))}</text>`
    );
  }

  const labelStep = Math.max(1, Math.ceil(points.length / 10));
  const xLabels: string[] = [];
  const marks: string[] = [];
  const linePts: string[] = [];
  const barStep = plotW / points.length;
  const barW = Math.max(8, Math.min(54, barStep * 0.66));
  const zeroY = yToPx(Math.max(minY, Math.min(maxY, 0)));

  points.forEach((pt, idx) => {
    const cx = xPos(pt, idx);
    const cy = yToPx(pt.value);
    const active = idx === activeIndex;
    const pointAria = `${pt.label}: ${pt.value}${config.yUnit.trim() ? ` ${config.yUnit.trim()}` : ""}`;

    if (idx % labelStep === 0 || idx === points.length - 1) {
      const shortLbl = pt.label.length > 12 ? `${pt.label.slice(0, 11)}…` : pt.label;
      xLabels.push(
        `<text x="${cx.toFixed(1)}" y="${H - PAD_B + 20}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" fill="${CHART_INK}">${escapeHtml(shortLbl)}</text>`
      );
    }

    if (config.chartType === "bar") {
      const topY = Math.min(cy, zeroY);
      const barH = Math.max(3, Math.abs(zeroY - cy));
      const stroke = active ? CHART_INK : swatch.darkStroke;
      const sw = active ? 3 : 1.5;
      marks.push(
        `<rect class="cs-point" data-point-index="${idx}" x="${(cx - barW / 2).toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="url(#${swatch.patternId})" stroke="${stroke}" stroke-width="${sw}" aria-label="${escapeHtml(pointAria)}" />`
      );
    } else {
      linePts.push(`${cx.toFixed(1)},${cy.toFixed(1)}`);
      marks.push(
        renderMarker(
          swatch.marker,
          cx,
          cy,
          active ? 7 : 5.5,
          swatch.hex,
          active ? CHART_INK : "#ffffff",
          active,
          idx,
          pointAria
        )
      );
    }
  });

  const seriesLine =
    config.chartType === "line" && linePts.length > 1
      ? `<polyline fill="none" stroke="${swatch.hex}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${linePts.join(" ")}" />`
      : "";

  const xUnitTxt = escapeHtml(config.xUnit.trim() || "Category");
  const yUnitTxt = escapeHtml(config.yUnit.trim() || "Value");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 ${W} ${H}">`,
    `  <title id="cs-title">${safeTitle}</title>`,
    `  <desc id="cs-desc">${safeDesc}</desc>`,
    `  ${buildPatternDefs(swatch.hex, swatch.darkStroke)}`,
    `  <rect width="${W}" height="${H}" fill="${CHART_BG}" />`,
    `  <text x="${PAD_L}" y="28" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="${CHART_INK}">${safeTitle}</text>`,
    `  <text x="${PAD_L}" y="45" font-family="system-ui, sans-serif" font-size="12" fill="${CHART_MUTED}">${escapeHtml(swatch.name)} · ${escapeHtml(config.chartType.toUpperCase())}</text>`,
    `  ${gridLines.join("\n  ")}`,
    `  <line x1="${PAD_L}" y1="${PAD_T}" x2="${PAD_L}" y2="${H - PAD_B}" stroke="${CHART_INK}" stroke-width="1.5" />`,
    `  <line x1="${PAD_L}" y1="${H - PAD_B}" x2="${W - PAD_R}" y2="${H - PAD_B}" stroke="${CHART_INK}" stroke-width="1.5" />`,
    `  ${seriesLine}`,
    `  ${marks.join("\n  ")}`,
    `  ${xLabels.join("\n  ")}`,
    `  <text x="${(PAD_L + (W - PAD_R)) / 2}" y="${H - 16}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="600" fill="${CHART_INK}">${xUnitTxt}</text>`,
    `  <text x="18" y="${PAD_T + plotH / 2}" transform="rotate(-90 18 ${PAD_T + plotH / 2})" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="600" fill="${CHART_INK}">${yUnitTxt}</text>`,
    `</svg>`
  ].join("\n");
}
