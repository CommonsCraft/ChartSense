// @module: chartsense.core.storage
// @purpose: Local-only browser state persistence and safe HTML/XML escaping helpers.
// @depends-on: chartsense.core.types, chartsense.core.samples
// @exports: STORAGE_KEY, escapeHtml, createDefaultState, loadStoredState, saveStoredState

import { getSampleById } from "./samples";
import type { ChartState, ChartThemeId, SortMode } from "./types";

export const STORAGE_KEY = "chartsense_v1_state";

const VALID_THEMES = new Set<ChartThemeId>(["light", "dark-hc", "print-mono"]);
const VALID_SORTS = new Set<SortMode>([
  "source",
  "label-asc",
  "label-desc",
  "value-asc",
  "value-desc"
]);

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function createDefaultState(sampleId = "library-checkouts"): ChartState {
  const sample = getSampleById(sampleId);
  return {
    sampleId: sample.id,
    rawCsv: sample.csv,
    config: {
      chartType: sample.chartType,
      xCol: 0,
      yCol: 1,
      extraYCols: sample.extraYCols ? [...sample.extraYCols] : [],
      title: sample.title,
      altSummary: sample.altSummary,
      xUnit: sample.xUnit,
      yUnit: sample.yUnit,
      paletteIndex: 0,
      theme: "light",
      sortMode: "source",
      thresholdValue: sample.thresholdValue ?? null,
      thresholdLabel: sample.thresholdLabel ?? ""
    },
    sonify: {
      scaleMode: "linear",
      minHz: 220,
      maxHz: 880,
      stepMs: 260
    }
  };
}

function sanitizeExtraCols(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0);
}

export function loadStoredState(): ChartState {
  const fallback = createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ChartState>;
    if (!parsed || typeof parsed.rawCsv !== "string" || !parsed.config || !parsed.sonify) {
      return fallback;
    }
    const rawTheme = parsed.config.theme as ChartThemeId | undefined;
    const rawSort = parsed.config.sortMode as SortMode | undefined;
    const rawThreshold = parsed.config.thresholdValue;
    return {
      sampleId: typeof parsed.sampleId === "string" ? parsed.sampleId : fallback.sampleId,
      rawCsv: parsed.rawCsv,
      config: {
        chartType:
          parsed.config.chartType === "line" || parsed.config.chartType === "scatter"
            ? parsed.config.chartType
            : "bar",
        xCol: Number.isInteger(parsed.config.xCol) ? Math.max(0, parsed.config.xCol) : 0,
        yCol: Number.isInteger(parsed.config.yCol) ? Math.max(0, parsed.config.yCol) : 1,
        extraYCols: sanitizeExtraCols(parsed.config.extraYCols),
        title:
          typeof parsed.config.title === "string" ? parsed.config.title : fallback.config.title,
        altSummary:
          typeof parsed.config.altSummary === "string"
            ? parsed.config.altSummary
            : fallback.config.altSummary,
        xUnit: typeof parsed.config.xUnit === "string" ? parsed.config.xUnit : "",
        yUnit: typeof parsed.config.yUnit === "string" ? parsed.config.yUnit : "",
        paletteIndex: Number.isInteger(parsed.config.paletteIndex)
          ? Math.max(0, parsed.config.paletteIndex)
          : 0,
        theme: rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : "light",
        sortMode: rawSort && VALID_SORTS.has(rawSort) ? rawSort : "source",
        thresholdValue:
          typeof rawThreshold === "number" && Number.isFinite(rawThreshold) ? rawThreshold : null,
        thresholdLabel:
          typeof parsed.config.thresholdLabel === "string" ? parsed.config.thresholdLabel : ""
      },
      sonify: {
        scaleMode: parsed.sonify.scaleMode === "log" ? "log" : "linear",
        minHz: Number.isFinite(parsed.sonify.minHz) ? parsed.sonify.minHz : 220,
        maxHz: Number.isFinite(parsed.sonify.maxHz) ? parsed.sonify.maxHz : 880,
        stepMs: Number.isFinite(parsed.sonify.stepMs) ? parsed.sonify.stepMs : 260
      }
    };
  } catch (err) {
    void err;
    return fallback;
  }
}

export function saveStoredState(state: ChartState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    void err;
  }
}
