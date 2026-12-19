// @module: chartsense.features.chart.svgPrimitives
// @purpose: Themed SVG pattern definitions, distinct marker glyphs, and horizontal legend rendering for multi-series charts.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage
// @exports: buildThemePatternDefs, renderMarker, renderLegendRow

import { getThemeSwatch, type ChartTheme } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type { ChartType, SeriesData } from "../../core/types";

function patternBody(
  patternId: string,
  fillHex: string,
  darkStroke: string,
  accent: string,
  domId: string
): string {
  if (patternId === "pat-diag") {
    return [
      `  <pattern id="${domId}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`,
      `    <rect width="10" height="10" fill="${fillHex}" />`,
      `    <line x1="0" y1="0" x2="0" y2="10" stroke="${accent}" stroke-width="2.2" stroke-opacity="0.6" />`,
      `    <line x1="5" y1="0" x2="5" y2="10" stroke="${darkStroke}" stroke-width="1.8" stroke-opacity="0.45" />`,
      `  </pattern>`
    ].join("\n");
  }

  if (patternId === "pat-dots") {
    return [
      `  <pattern id="${domId}" width="10" height="10" patternUnits="userSpaceOnUse">`,
      `    <rect width="10" height="10" fill="${fillHex}" />`,
      `    <circle cx="5" cy="5" r="2.2" fill="${accent}" fill-opacity="0.78" />`,
      `  </pattern>`
    ].join("\n");
  }

  if (patternId === "pat-grid") {
    return [
      `  <pattern id="${domId}" width="10" height="10" patternUnits="userSpaceOnUse">`,
      `    <rect width="10" height="10" fill="${fillHex}" />`,
      `    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="${accent}" stroke-width="1.8" stroke-opacity="0.68" />`,
      `  </pattern>`
    ].join("\n");
  }

  if (patternId === "pat-hstripe") {
    return [
      `  <pattern id="${domId}" width="8" height="8" patternUnits="userSpaceOnUse">`,
      `    <rect width="8" height="8" fill="${fillHex}" />`,
      `    <line x1="0" y1="4" x2="8" y2="4" stroke="${accent}" stroke-width="2.2" stroke-opacity="0.7" />`,
      `  </pattern>`
    ].join("\n");
  }

  return [
    `  <pattern id="${domId}" width="8" height="8" patternUnits="userSpaceOnUse">`,
    `    <rect width="8" height="8" fill="${fillHex}" />`,
    `    <line x1="4" y1="0" x2="4" y2="8" stroke="${accent}" stroke-width="2.2" stroke-opacity="0.7" />`,
    `  </pattern>`
  ].join("\n");
}

export function buildThemePatternDefs(
  theme: ChartTheme,
  series: readonly SeriesData[],
  fallbackPaletteIndex: number
): string {
  const blocks: string[] = ["<defs>"];
  const entries =
    series.length > 0
      ? series.map((s, idx) => ({ swatch: getThemeSwatch(theme, s.swatchIndex), idx }))
      : [{ swatch: getThemeSwatch(theme, fallbackPaletteIndex), idx: 0 }];

  for (const { swatch, idx } of entries) {
    blocks.push(
      patternBody(
        swatch.patternId,
        swatch.hex,
        swatch.darkStroke,
        theme.patternAccent,
        `pat-s${idx}`
      )
    );
    if (idx === 0) {
      blocks.push(
        patternBody(
          swatch.patternId,
          swatch.hex,
          swatch.darkStroke,
          theme.patternAccent,
          swatch.patternId
        )
      );
    }
  }
  blocks.push("</defs>");
  return blocks.join("\n");
}

export function renderMarker(
  shape: "circle" | "square" | "triangle" | "diamond" | "cross",
  cx: number,
  cy: number,
  r: number,
  fill: string,
  outline: string,
  focusRing: string,
  active: boolean,
  seriesIdx: number,
  pointIdx: number,
  ariaLabel: string
): string {
  const sw = active ? 3 : 2;
  const stroke = active ? focusRing : outline;
  const ring = active
    ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r + 5.5}" fill="none" stroke="${focusRing}" stroke-width="2.5" stroke-dasharray="3 2" />`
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
    glyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${outline}" stroke="${fill}" stroke-width="${sw}" /><path d="${d}" stroke="${fill}" stroke-width="2.4" />`;
  } else {
    glyph = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  }
  return `<g class="cs-point" data-series-index="${seriesIdx}" data-point-index="${pointIdx}" aria-label="${escapeHtml(ariaLabel)}">${ring}${glyph}</g>`;
}

export function renderLegendRow(
  series: readonly SeriesData[],
  theme: ChartTheme,
  chartType: ChartType,
  padL: number,
  y: number
): string {
  if (series.length <= 1) return "";
  const items: string[] = [];
  let cursorX = padL;
  const maxRight = 736;

  series.forEach((s, idx) => {
    const swatch = getThemeSwatch(theme, s.swatchIndex);
    const labelText = s.name.length > 20 ? `${s.name.slice(0, 19)}…` : s.name;
    const itemW = Math.min(180, Math.max(92, 34 + labelText.length * 6.5));
    if (cursorX + itemW > maxRight) return;

    if (chartType === "bar") {
      items.push(
        `<rect x="${cursorX.toFixed(1)}" y="${(y - 10).toFixed(1)}" width="16" height="12" rx="2" fill="url(#pat-s${idx})" stroke="${theme.axis}" stroke-width="1" />`
      );
    } else if (chartType === "line") {
      const dash = theme.strokeDashes[idx % theme.strokeDashes.length] ?? "";
      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
      items.push(
        `<line x1="${cursorX.toFixed(1)}" y1="${(y - 4).toFixed(1)}" x2="${(cursorX + 20).toFixed(1)}" y2="${(y - 4).toFixed(1)}" stroke="${swatch.hex}" stroke-width="3"${dashAttr} />`,
        renderMarker(
          swatch.marker,
          cursorX + 10,
          y - 4,
          4,
          swatch.hex,
          theme.markerOutline,
          theme.focusRing,
          false,
          idx,
          -1,
          s.name
        )
      );
    } else {
      items.push(
        renderMarker(
          swatch.marker,
          cursorX + 8,
          y - 4,
          4.5,
          swatch.hex,
          theme.markerOutline,
          theme.focusRing,
          false,
          idx,
          -1,
          s.name
        )
      );
    }
    items.push(
      `<text x="${(cursorX + 25).toFixed(1)}" y="${y.toFixed(1)}" font-family="system-ui, sans-serif" font-size="11.5" font-weight="600" fill="${theme.ink}">${escapeHtml(labelText)}</text>`
    );
    cursorX += itemW;
  });

  return `<g class="cs-legend" role="list" aria-label="Series legend">${items.join("\n  ")}</g>`;
}
