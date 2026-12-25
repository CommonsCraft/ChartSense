// @module: chartsense.features.chart.thresholdLayer
// @purpose: Collision-aware SVG threshold reference line and pill callout placement helper.
// @depends-on: chartsense.core.types, chartsense.core.palette, chartsense.core.storage, chartsense.features.chart.trendSummary
// @exports: buildThresholdLayerSvg

import type { ChartTheme } from "../../core/palette";
import { escapeHtml } from "../../core/storage";
import type { ChartConfig, MultiSeriesDataset } from "../../core/types";
import { formatCompactNumber } from "./trendSummary";

export interface ThresholdGeometry {
  width: number;
  height: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  yToPx: (v: number) => number;
  catCenterX: (catIdx: number, xNumeric: number | null) => number;
}

function scorePillBox(
  px: number,
  py: number,
  pillW: number,
  pillH: number,
  dataset: MultiSeriesDataset,
  config: ChartConfig,
  geom: ThresholdGeometry
): number {
  let penalty = py < geom.padT + 2 || py + pillH > geom.height - geom.padB - 2 ? 1000 : 0;

  for (const s of dataset.series) {
    for (const pt of s.points) {
      const cx = geom.catCenterX(pt.index, pt.xNumeric);
      const cy = geom.yToPx(pt.value);
      if (cx >= px - 6 && cx <= px + pillW + 6 && cy >= py - 6 && cy <= py + pillH + 6) {
        penalty += 100;
      }
    }

    if (config.chartType !== "line") continue;

    const pts = s.points.map((pt) => [
      geom.catCenterX(pt.index, pt.xNumeric),
      geom.yToPx(pt.value)
    ]);
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [x1, y1] = pts[i]!;
      const [x2, y2] = pts[i + 1]!;
      for (let t = 0; t <= 8; t += 1) {
        const f = t / 8;
        const sx = x1! + (x2! - x1!) * f;
        const sy = y1! + (y2! - y1!) * f;
        if (sx >= px - 4 && sx <= px + pillW + 4 && sy >= py - 4 && sy <= py + pillH + 4) {
          penalty += 10;
        }
      }
    }
  }

  return penalty;
}

export function buildThresholdLayerSvg(
  dataset: MultiSeriesDataset,
  config: ChartConfig,
  theme: ChartTheme,
  geom: ThresholdGeometry
): string {
  if (typeof config.thresholdValue !== "number" || !Number.isFinite(config.thresholdValue)) {
    return "";
  }

  const ty = geom.yToPx(config.thresholdValue);
  const trimmedUnit = config.yUnit.trim();
  const unitSuffix = trimmedUnit === "%" ? "%" : trimmedUnit ? ` ${trimmedUnit}` : "";
  const labelBase = config.thresholdLabel.trim() || "Target";
  const fullText = `${labelBase}: ${formatCompactNumber(config.thresholdValue)}${unitSuffix}`;

  const pillW = Math.min(260, Math.max(88, fullText.length * 6.0 + 14));
  const pillH = 19;
  const minPillX = geom.padL + 10;
  const maxPillX = Math.max(minPillX, geom.width - geom.padR - pillW - 4);
  const aboveY = ty - 24;
  const belowY = ty + 6;

  const preferAbove = ty >= geom.padT + 26;
  const candidates: Array<[number, number]> = [
    [maxPillX, preferAbove ? aboveY : belowY],
    [minPillX, preferAbove ? aboveY : belowY],
    [maxPillX, preferAbove ? belowY : aboveY],
    [minPillX, preferAbove ? belowY : aboveY]
  ];

  let best = candidates[0]!;
  let bestScore = scorePillBox(best[0], best[1], pillW, pillH, dataset, config, geom);

  for (const cand of candidates.slice(1)) {
    const score = scorePillBox(cand[0], cand[1], pillW, pillH, dataset, config, geom);
    if (score < bestScore) {
      best = cand;
      bestScore = score;
    }
  }

  const [pillX, pillY] = best;
  const textY = pillY + 13;

  return [
    `<g class="cs-threshold" aria-label="${escapeHtml(fullText)}">`,
    `    <line x1="${geom.padL}" y1="${ty.toFixed(1)}" x2="${geom.width - geom.padR}" y2="${ty.toFixed(1)}" stroke="${theme.threshold}" stroke-width="2.2" stroke-dasharray="10 4 2 4" />`,
    `    <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="4" fill="${theme.bg}" fill-opacity="0.96" stroke="${theme.threshold}" stroke-width="1" />`,
    `    <text x="${(pillX + pillW - 8).toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="end" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="${theme.threshold}">${escapeHtml(fullText)}</text>`,
    `  </g>`
  ].join("\n");
}
