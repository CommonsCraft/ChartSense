// @module: chartsense.core.palette
// @purpose: Okabe-Ito colorblind-safe palette, SVG pattern/marker tokens, and WCAG 2.2 luminance contrast helpers.
// @depends-on: none
// @exports: PaletteSwatch, OKABE_ITO_PALETTE, CHART_BG, CHART_INK, hexToRgb, relativeLuminance, contrastRatio, getSwatch

export interface PaletteSwatch {
  id: string;
  name: string;
  hex: string;
  darkStroke: string;
  patternId: string;
  marker: "circle" | "square" | "triangle" | "diamond" | "cross";
}

export const CHART_BG = "#ffffff";
export const CHART_INK = "#111827";
export const CHART_MUTED = "#475569";

export const OKABE_ITO_PALETTE: readonly PaletteSwatch[] = [
  {
    id: "blue",
    name: "Okabe-Ito Blue",
    hex: "#0072B2",
    darkStroke: "#004B76",
    patternId: "pat-diag",
    marker: "circle"
  },
  {
    id: "vermilion",
    name: "Okabe-Ito Vermilion",
    hex: "#D55E00",
    darkStroke: "#8C3D00",
    patternId: "pat-dots",
    marker: "square"
  },
  {
    id: "green",
    name: "Okabe-Ito Bluish Green",
    hex: "#007B5A",
    darkStroke: "#004D38",
    patternId: "pat-grid",
    marker: "triangle"
  },
  {
    id: "purple",
    name: "Okabe-Ito Reddish Purple",
    hex: "#9E4F7E",
    darkStroke: "#6B3054",
    patternId: "pat-hstripe",
    marker: "diamond"
  },
  {
    id: "orange",
    name: "Okabe-Ito Deep Amber",
    hex: "#A66300",
    darkStroke: "#6E4100",
    patternId: "pat-vstripe",
    marker: "cross"
  }
];

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function linearChannel(c255: number): number {
  const srgb = c255 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
}

export function getSwatch(index: number): PaletteSwatch {
  const safe = Math.abs(Math.trunc(index)) % OKABE_ITO_PALETTE.length;
  return OKABE_ITO_PALETTE[safe]!;
}
