// @module: chartsense.features.ui.exportActions
// @purpose: Local file import/export action wiring for ChartSense HTML bundles, SVGs, CSVs, and project JSON.
// @depends-on: chartsense.core.types, chartsense.features.chart.trendSummary, chartsense.features.export.bundleExport, chartsense.features.ui.announcer
// @exports: ExportPorts, wireFileActions

import type { ChartState, DataPoint } from "../../core/types";
import { computeTrendSummary } from "../chart/trendSummary";
import {
  buildAccessibleHtmlBundle,
  buildProjectJson,
  buildStandaloneSvg
} from "../export/bundleExport";
import type { AriaAnnouncer } from "./announcer";

export interface ExportPorts {
  root: HTMLElement;
  announcer: AriaAnnouncer;
  getState: () => ChartState;
  getPoints: () => readonly DataPoint[];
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
    const pts = ports.getPoints();
    const summary = computeTrendSummary(pts, 0, st.config.yUnit);
    const html = buildAccessibleHtmlBundle(pts, st.config, summary);
    triggerDownload(`${slugBase(st.config.title)}.html`, html, "text/html;charset=utf-8");
    ports.announcer.announceImmediate("Exported accessible HTML + table bundle.");
  });

  q("btn-export-svg").addEventListener("click", () => {
    const st = ports.getState();
    const svg = buildStandaloneSvg(ports.getPoints(), st.config);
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
      const st = ports.getState();
      if (typeof parsed.rawCsv !== "string" || !parsed.config || !parsed.sonify) {
        ports.announcer.announceImmediate("Invalid ChartSense JSON project file.");
        return;
      }
      ports.onLoadProject(
        {
          sampleId: typeof parsed.sampleId === "string" ? parsed.sampleId : st.sampleId,
          rawCsv: parsed.rawCsv,
          config: parsed.config,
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
