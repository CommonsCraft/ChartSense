// @module: chartsense.features.ui.exportActions
// @purpose: Local file import/export action wiring for ChartSense multi-series HTML bundles, SVGs, CSVs, and project JSON.
// @depends-on: chartsense.core.types, chartsense.core.storage, chartsense.features.chart.trendSummary, chartsense.features.export.bundleExport, chartsense.features.ui.announcer
// @exports: ExportPorts, wireFileActions

import { createDefaultState } from "../../core/storage";
import type {
  ChartConfig,
  ChartState,
  ChartThemeId,
  MultiSeriesDataset,
  SortMode
} from "../../core/types";
import { computeTrendSummary } from "../chart/trendSummary";
import {
  buildMultiSeriesHtmlBundle,
  buildMultiSeriesSvg,
  buildProjectJson
} from "../export/bundleExport";
import type { AriaAnnouncer } from "./announcer";

export interface ExportPorts {
  root: HTMLElement;
  announcer: AriaAnnouncer;
  getState: () => ChartState;
  getDataset: () => MultiSeriesDataset;
  onLoadCsv: (csvText: string, fileName: string) => void;
  onLoadProject: (nextState: ChartState, fileName: string) => void;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugBase(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean || "chartsense-chart";
}

export function wireFileActions(ports: ExportPorts): void {
  const q = <T extends HTMLElement>(id: string): T => ports.root.querySelector<T>(`#${id}`)!;

  q<HTMLInputElement>("input-csv-file").addEventListener("change", async () => {
    const file = q<HTMLInputElement>("input-csv-file").files?.[0];
    if (!file) return;
    ports.onLoadCsv(await file.text(), file.name);
  });

  q("btn-export-html").addEventListener("click", () => {
    const st = ports.getState();
    const dataset = ports.getDataset();
    const primaryPts = dataset.series[0]?.points ?? [];
    const summary = computeTrendSummary(primaryPts, dataset.missingCount, st.config.yUnit);
    const html = buildMultiSeriesHtmlBundle(dataset, st.config, summary);
    triggerDownload(`${slugBase(st.config.title)}.html`, html, "text/html;charset=utf-8");
    ports.announcer.announceImmediate("Exported accessible HTML + table bundle.");
  });

  q("btn-export-svg").addEventListener("click", () => {
    const st = ports.getState();
    const svg = buildMultiSeriesSvg(ports.getDataset(), st.config);
    triggerDownload(`${slugBase(st.config.title)}.svg`, svg, "image/svg+xml;charset=utf-8");
    ports.announcer.announceImmediate("Exported accessible standalone SVG.");
  });

  q("btn-export-json").addEventListener("click", () => {
    const st = ports.getState();
    triggerDownload(
      `${slugBase(st.config.title)}.chartsense.json`,
      buildProjectJson(st),
      "application/json;charset=utf-8"
    );
    ports.announcer.announceImmediate("Saved ChartSense JSON project locally.");
  });

  q<HTMLInputElement>("input-import-json").addEventListener("change", async () => {
    const file = q<HTMLInputElement>("input-import-json").files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ChartState>;
      const fallback = createDefaultState();
      if (typeof parsed.rawCsv !== "string" || !parsed.config || !parsed.sonify) {
        ports.announcer.announceImmediate("Invalid ChartSense JSON project file.");
        return;
      }
      const nextTheme: ChartThemeId =
        parsed.config.theme === "dark-hc" || parsed.config.theme === "print-mono"
          ? parsed.config.theme
          : "light";
      const nextSort: SortMode =
        parsed.config.sortMode === "label-asc" ||
        parsed.config.sortMode === "label-desc" ||
        parsed.config.sortMode === "value-asc" ||
        parsed.config.sortMode === "value-desc"
          ? parsed.config.sortMode
          : "source";
      const nextConfig: ChartConfig = {
        ...fallback.config,
        ...parsed.config,
        extraYCols: Array.isArray(parsed.config.extraYCols)
          ? parsed.config.extraYCols.filter((n): n is number => Number.isInteger(n) && n >= 0)
          : [],
        theme: nextTheme,
        sortMode: nextSort
      };
      ports.onLoadProject(
        {
          sampleId: typeof parsed.sampleId === "string" ? parsed.sampleId : fallback.sampleId,
          rawCsv: parsed.rawCsv,
          config: nextConfig,
          sonify: parsed.sonify
        },
        file.name
      );
    } catch (err) {
      void err;
      ports.announcer.announceImmediate("Could not parse JSON project file.");
    }
  });
}
