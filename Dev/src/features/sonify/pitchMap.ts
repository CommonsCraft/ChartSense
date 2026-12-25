// @module: chartsense.features.sonify.pitchMap
// @purpose: Pure linear and logarithmic pitch mapping plus accessible data-point spoken announcement formatting.
// @depends-on: chartsense.core.types
// @exports: MIN_SAFE_HZ, MAX_SAFE_HZ, clampFrequencyHz, mapValueToHz, formatPointAnnouncement

import type { ChartConfig, DataPoint, ScaleMode } from "../../core/types";

export const MIN_SAFE_HZ = 110;
export const MAX_SAFE_HZ = 1760;

export function clampFrequencyHz(hz: number): number {
  if (!Number.isFinite(hz)) return 440;
  return Math.min(MAX_SAFE_HZ, Math.max(MIN_SAFE_HZ, hz));
}

export function mapValueToHz(
  value: number,
  minVal: number,
  maxVal: number,
  minHz: number,
  maxHz: number,
  scaleMode: ScaleMode
): { hz: number; usedLinearFallback: boolean } {
  const lowHz = clampFrequencyHz(Math.min(minHz, maxHz));
  const highHz = clampFrequencyHz(Math.max(minHz, maxHz));
  if (!Number.isFinite(value) || !Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return { hz: (lowHz + highHz) / 2, usedLinearFallback: false };
  }
  if (Math.abs(maxVal - minVal) < 1e-12) {
    return { hz: Number(((lowHz + highHz) / 2).toFixed(2)), usedLinearFallback: false };
  }

  let usedLinearFallback = false;
  let ratio: number;

  if (scaleMode === "log") {
    if (minVal > 0 && value > 0 && maxVal > 0) {
      const logMin = Math.log10(minVal);
      const logMax = Math.log10(maxVal);
      ratio = (Math.log10(value) - logMin) / (logMax - logMin);
    } else {
      usedLinearFallback = true;
      ratio = (value - minVal) / (maxVal - minVal);
    }
  } else {
    ratio = (value - minVal) / (maxVal - minVal);
  }

  const clamped = Math.min(1, Math.max(0, ratio));
  const hz = lowHz + clamped * (highHz - lowHz);
  return { hz: Number(hz.toFixed(2)), usedLinearFallback };
}

export function formatPointAnnouncement(
  point: DataPoint,
  index: number,
  total: number,
  config: ChartConfig,
  hz: number,
  seriesName?: string
): string {
  const trimmedUnit = config.yUnit.trim();
  const unitSuffix = trimmedUnit === "%" ? "%" : trimmedUnit ? ` ${trimmedUnit}` : "";
  const xUnitPrefix = config.xUnit.trim() ? `${config.xUnit.trim()} ` : "";
  const seriesPrefix = seriesName && seriesName.trim() ? `Series ${seriesName.trim()} · ` : "";
  return `${seriesPrefix}Point ${index + 1} of ${total}: ${xUnitPrefix}${point.label}, ${point.value}${unitSuffix} (${Math.round(hz)} Hz).`;
}
