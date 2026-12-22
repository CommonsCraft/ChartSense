// @module: chartsense.features.chart.axisScale
// @purpose: Computes clean human-friendly Y-axis bounds and evenly spaced tick values for accessible SVG charts.
// @depends-on: none
// @exports: NiceAxisScale, computeNiceAxis

export interface NiceAxisScale {
  minY: number;
  maxY: number;
  step: number;
  ticks: number[];
}

const NICE_MULTIPLIERS = [1, 2, 2.5, 5] as const;

function cleanFloat(val: number): number {
  const rounded = Number(val.toPrecision(12));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function computeNiceAxis(
  rawMin: number,
  rawMax: number,
  isBar: boolean,
  extraValue?: number | null
): NiceAxisScale {
  let minVal = Number.isFinite(rawMin) ? rawMin : 0;
  let maxVal = Number.isFinite(rawMax) ? rawMax : 1;

  if (typeof extraValue === "number" && Number.isFinite(extraValue)) {
    minVal = Math.min(minVal, extraValue);
    maxVal = Math.max(maxVal, extraValue);
  }

  if (isBar) {
    minVal = Math.min(0, minVal);
  }

  if (maxVal <= minVal) {
    maxVal = minVal + 1;
  }

  const span = maxVal - minVal;
  const baseExp = Math.floor(Math.log10(span));

  let bestInRange: {
    minY: number;
    maxY: number;
    step: number;
    tickCount: number;
    waste: number;
  } | null = null;
  let bestFallback: {
    minY: number;
    maxY: number;
    step: number;
    tickCount: number;
    dist: number;
    waste: number;
  } | null = null;

  for (let exp = baseExp - 1; exp <= baseExp + 1; exp += 1) {
    const scale = 10 ** exp;
    for (const mult of NICE_MULTIPLIERS) {
      const step = cleanFloat(mult * scale);
      if (step <= 0 || !Number.isFinite(step)) continue;

      let niceMin = cleanFloat(Math.floor(minVal / step) * step);
      if (isBar && minVal >= 0) {
        niceMin = 0;
      }

      let niceMax = cleanFloat(Math.ceil(maxVal / step) * step);
      if (niceMax <= niceMin) {
        niceMax = cleanFloat(niceMin + step);
      }

      const tickCount = Math.round((niceMax - niceMin) / step) + 1;
      const waste = (niceMax - niceMin) / span;

      if (tickCount >= 4 && tickCount <= 6) {
        if (!bestInRange || waste < bestInRange.waste) {
          bestInRange = { minY: niceMin, maxY: niceMax, step, tickCount, waste };
        }
      }

      const dist = Math.abs(tickCount - 5);
      if (
        !bestFallback ||
        dist < bestFallback.dist ||
        (dist === bestFallback.dist && waste < bestFallback.waste)
      ) {
        bestFallback = { minY: niceMin, maxY: niceMax, step, tickCount, dist, waste };
      }
    }
  }

  const chosen = bestInRange ??
    bestFallback ?? { minY: minVal, maxY: maxVal, step: span / 4, tickCount: 5 };
  const ticks: number[] = [];
  for (let i = 0; i < chosen.tickCount; i += 1) {
    ticks.push(cleanFloat(chosen.minY + i * chosen.step));
  }

  return {
    minY: chosen.minY,
    maxY: chosen.maxY,
    step: chosen.step,
    ticks
  };
}
