// @module: chartsense.core.palette
// @purpose: Okabe-Ito colorblind-safe palette, multi-theme high-contrast tokens, SVG pattern/marker definitions, and WCAG luminance contrast math.
// @depends-on: chartsense.core.types
// @exports: PaletteSwatch, ChartTheme, OKABE_ITO_PALETTE, SERIES_DASHES, CHART_THEMES, CHART_BG, CHART_INK, CHART_MUTED, hexToRgb, relativeLuminance, contrastRatio, getSwatch, getChartTheme, getThemeSwatch

import type { ChartThemeId } from "./types";

export interface PaletteSwatch {
  id: string;
  name: string;
  hex: string;
  darkStroke: string;
  patternId: string;
  marker: "circle" | "square" | "triangle" | "diamond" | "cross";
}

export interface ChartTheme {
  id: ChartThemeId;
  name: string;
  bg: string;
  ink: string;
  muted: string;
  grid: string;
  axis: string;
  focusRing: string;
  markerOutline: string;
  patternAccent: string;
  threshold: string;
  swatches: readonly PaletteSwatch[];
  strokeDashes: readonly string[];
}

export const CHART_BG = "#ffffff";
export const CHART_INK = "#111827";
export const CHART_MUTED = "#475569";

export const SERIES_DASHES: readonly string[] = ["", "8 4", "3 3", "10 3 2 3", "5 2"];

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

const DARK_HC_SWATCHES: readonly PaletteSwatch[] = [
  {
    id: "sky",
    name: "High-Contrast Sky",
    hex: "#56B4E9",
    darkStroke: "#0E3A52",
    patternId: "pat-diag",
    marker: "circle"
  },
  {
    id: "amber",
    name: "High-Contrast Amber",
    hex: "#F0B429",
    darkStroke: "#5C4004",
    patternId: "pat-dots",
    marker: "square"
  },
  {
    id: "mint",
    name: "High-Contrast Mint",
    hex: "#38D39F",
    darkStroke: "#0B4A35",
    patternId: "pat-grid",
    marker: "triangle"
  },
  {
    id: "orchid",
    name: "High-Contrast Orchid",
    hex: "#E292D0",
    darkStroke: "#571E4B",
    patternId: "pat-hstripe",
    marker: "diamond"
  },
  {
    id: "coral",
    name: "High-Contrast Coral",
    hex: "#FF8A5B",
    darkStroke: "#6B260C",
    patternId: "pat-vstripe",
    marker: "cross"
  }
];

const PRINT_MONO_SWATCHES: readonly PaletteSwatch[] = [
  {
    id: "ink-1",
    name: "Mono Diagonal Ink",
    hex: "#111111",
    darkStroke: "#000000",
    patternId: "pat-diag",
    marker: "circle"
  },
  {
    id: "ink-2",
    name: "Mono Dotted Charcoal",
    hex: "#262626",
    darkStroke: "#000000",
    patternId: "pat-dots",
    marker: "square"
  },
  {
    id: "ink-3",
    name: "Mono Cross-Grid Slate",
    hex: "#3D3D3D",
    darkStroke: "#000000",
    patternId: "pat-grid",
    marker: "triangle"
  },
  {
    id: "ink-4",
    name: "Mono Horizontal Hatch",
    hex: "#1F2937",
    darkStroke: "#000000",
    patternId: "pat-hstripe",
    marker: "diamond"
  },
  {
    id: "ink-5",
    name: "Mono Vertical Hatch",
    hex: "#4B5563",
    darkStroke: "#000000",
    patternId: "pat-vstripe",
    marker: "cross"
  }
];

export const CHART_THEMES: Record<ChartThemeId, ChartTheme> = {
  light: {
    id: "light",
    name: "Light Standard",
    bg: CHART_BG,
    ink: CHART_INK,
    muted: CHART_MUTED,
    grid: "#e2e8f0",
    axis: CHART_INK,
    focusRing: CHART_INK,
    markerOutline: "#ffffff",
    patternAccent: "#ffffff",
    threshold: "#9E1F36",
    swatches: OKABE_ITO_PALETTE,
    strokeDashes: SERIES_DASHES
  },
  "dark-hc": {
    id: "dark-hc",
    name: "Dark High-Contrast",
    bg: "#0b1020",
    ink: "#f8fafc",
    muted: "#cbd5e1",
    grid: "#334155",
    axis: "#f8fafc",
    focusRing: "#facc15",
    markerOutline: "#0b1020",
    patternAccent: "#0b1020",
    threshold: "#FACC15",
    swatches: DARK_HC_SWATCHES,
    strokeDashes: SERIES_DASHES
  },
  "print-mono": {
    id: "print-mono",
    name: "Print Monochrome",
    bg: "#ffffff",
    ink: "#000000",
    muted: "#333333",
    grid: "#cbd5e1",
    axis: "#000000",
    focusRing: "#000000",
    markerOutline: "#ffffff",
    patternAccent: "#ffffff",
    threshold: "#000000",
    swatches: PRINT_MONO_SWATCHES,
    strokeDashes: SERIES_DASHES
  }
};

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

export function getChartTheme(id: ChartThemeId): ChartTheme {
  return CHART_THEMES[id] ?? CHART_THEMES.light;
}

export function getThemeSwatch(theme: ChartTheme, index: number): PaletteSwatch {
  const safe = Math.abs(Math.trunc(index)) % theme.swatches.length;
  return theme.swatches[safe]!;
}
