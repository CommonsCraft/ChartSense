// @module: chartsense.features.ui.appUi
// @purpose: Interactive ChartSense workbench wiring CSV parsing, SVG rendering, audio sweeps, and keyboard exploration.
// @depends-on: chartsense.core.types, chartsense.core.csvParser, chartsense.core.samples, chartsense.core.storage, chartsense.features.chart.svgBuilder, chartsense.features.chart.trendSummary, chartsense.features.chart.wcagAudit, chartsense.features.export.bundleExport, chartsense.features.sonify.pitchMap, chartsense.features.sonify.audioEngine, chartsense.features.ui.announcer, chartsense.features.ui.exportActions, chartsense.features.ui.shellTemplate
// @exports: mountChartSense

import { extractSeriesPoints, parseDelimitedText } from "../../core/csvParser";
import { getSampleById, SAMPLE_DATASETS } from "../../core/samples";
import { createDefaultState, escapeHtml, saveStoredState } from "../../core/storage";
import type { ChartState, DataPoint, ParsedTable } from "../../core/types";
import { buildChartSvg } from "../chart/svgBuilder";
import { computeTrendSummary } from "../chart/trendSummary";
import { evaluateWcagPreflight, renderWcagPanelHtml } from "../chart/wcagAudit";
import { renderPairedDataTableHtml } from "../export/bundleExport";
import { createAudioSonifier } from "../sonify/audioEngine";
import { formatPointAnnouncement, mapValueToHz } from "../sonify/pitchMap";
import { createDebouncedAnnouncer } from "./announcer";
import { wireFileActions } from "./exportActions";
import { buildWorkbenchShellHtml } from "./shellTemplate";

export function mountChartSense(root: HTMLElement, initialState: ChartState): void {
  let state: ChartState = structuredClone(initialState);
  let activeIndex = -1;
  let currentPoints: DataPoint[] = [];
  let currentTable: ParsedTable = parseDelimitedText(state.rawCsv);

  const sampleOptions = SAMPLE_DATASETS.map(
    (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`
  ).join("");
  root.innerHTML = buildWorkbenchShellHtml(sampleOptions);

  const el = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;
  const announcer = createDebouncedAnnouncer(() =>
    root.querySelector<HTMLElement>("#status-banner")
  );
  const audio = createAudioSonifier();

  const syncColumns = (table: ParsedTable): void => {
    const xSel = el<HTMLSelectElement>("select-x-col");
    const ySel = el<HTMLSelectElement>("select-y-col");
    const opts = table.headers
      .map((h, i) => `<option value="${i}">${escapeHtml(h)}</option>`)
      .join("");
    xSel.innerHTML = opts;
    ySel.innerHTML = opts;

    if (table.headers.length > 0) {
      if (state.config.xCol >= table.headers.length) state.config.xCol = 0;
      if (state.config.yCol >= table.headers.length || state.config.yCol === state.config.xCol) {
        const numericAlt = table.numericColumns.find((c) => c !== state.config.xCol);
        state.config.yCol = numericAlt ?? Math.min(1, table.headers.length - 1);
      }
      xSel.value = String(state.config.xCol);
      ySel.value = String(state.config.yCol);
    }
  };

  const syncControlValues = (): void => {
    el<HTMLSelectElement>("select-sample").value = state.sampleId;
    el<HTMLSelectElement>("select-chart-type").value = state.config.chartType;
    el<HTMLSelectElement>("select-palette").value = String(state.config.paletteIndex);
    el<HTMLInputElement>("chart-title").value = state.config.title;
    el<HTMLTextAreaElement>("chart-alt").value = state.config.altSummary;
    el<HTMLInputElement>("chart-x-unit").value = state.config.xUnit;
    el<HTMLInputElement>("chart-y-unit").value = state.config.yUnit;
    el<HTMLTextAreaElement>("input-csv").value = state.rawCsv;
    el<HTMLSelectElement>("select-scale").value = state.sonify.scaleMode;
    el<HTMLInputElement>("sonify-min-hz").value = String(state.sonify.minHz);
    el<HTMLInputElement>("sonify-max-hz").value = String(state.sonify.maxHz);
    el<HTMLInputElement>("sonify-step-ms").value = String(state.sonify.stepMs);
  };

  const renderOutputs = (announceMode: "none" | "debounced" | "immediate" = "none"): void => {
    currentTable = parseDelimitedText(state.rawCsv);
    syncColumns(currentTable);
    const extracted = extractSeriesPoints(currentTable, state.config.xCol, state.config.yCol);
    currentPoints = extracted.points;
    if (activeIndex >= currentPoints.length) activeIndex = currentPoints.length - 1;

    const summary = computeTrendSummary(currentPoints, extracted.missingCount, state.config.yUnit);
    const truncNote = currentTable.truncated
      ? ` (Showing first 5,000 of ${currentTable.totalParsedRows} rows.)`
      : "";
    el("chart-stage").innerHTML = buildChartSvg(currentPoints, state.config, activeIndex);
    el("trend-summary").textContent = `${summary.sentence}${truncNote}`;
    el("table-panel").innerHTML =
      `<h2>Paired Data Table (${currentPoints.length} rows)</h2>` +
      renderPairedDataTableHtml(currentPoints, state.config, activeIndex);
    const checks = evaluateWcagPreflight(currentPoints, state.config, state.sonify);
    el("wcag-panel").innerHTML = renderWcagPanelHtml(checks);
    saveStoredState(state);

    if (announceMode === "debounced") {
      const passed = checks.filter((c) => c.passed).length;
      announcer.announceDebounced(
        `Chart updated: ${currentPoints.length} points (${summary.direction}). WCAG ${passed}/${checks.length}.`
      );
    }
  };

  const focusPoint = (nextIdx: number, playAudio: boolean): void => {
    if (currentPoints.length === 0) return;
    activeIndex = Math.max(0, Math.min(currentPoints.length - 1, nextIdx));
    renderOutputs("none");
    const pt = currentPoints[activeIndex]!;
    const vals = currentPoints.map((p) => p.value);
    const { hz } = mapValueToHz(
      pt.value,
      Math.min(...vals),
      Math.max(...vals),
      state.sonify.minHz,
      state.sonify.maxHz,
      state.sonify.scaleMode
    );
    if (playAudio) audio.playTone(hz);
    announcer.announceImmediate(
      formatPointAnnouncement(pt, activeIndex, currentPoints.length, state.config, hz)
    );
  };

  const toggleSweep = (): void => {
    const playBtn = el<HTMLButtonElement>("btn-play-audio");
    if (audio.isPlaying()) {
      audio.stop();
      playBtn.textContent = "Play Audio Sweep (P)";
      announcer.announceImmediate("Audio sweep stopped.");
      return;
    }
    if (currentPoints.length === 0) return;
    playBtn.textContent = "Stop Sweep (P)";
    audio.startSweep(
      currentPoints,
      state.sonify,
      (idx, hz) => {
        activeIndex = idx;
        renderOutputs("none");
        announcer.announceImmediate(
          formatPointAnnouncement(currentPoints[idx]!, idx, currentPoints.length, state.config, hz)
        );
      },
      () => {
        playBtn.textContent = "Play Audio Sweep (P)";
        announcer.announceImmediate("Audio sweep finished.");
      }
    );
  };

  syncControlValues();
  renderOutputs("none");

  wireFileActions({
    root,
    announcer,
    getState: () => state,
    getPoints: () => currentPoints,
    onLoadCsv: (csvText, fileName) => {
      state.rawCsv = csvText;
      activeIndex = -1;
      el<HTMLTextAreaElement>("input-csv").value = csvText;
      renderOutputs("immediate");
      announcer.announceImmediate(`Loaded local file ${fileName}.`);
    },
    onLoadProject: (nextState, fileName) => {
      state = nextState;
      activeIndex = -1;
      syncControlValues();
      renderOutputs("none");
      announcer.announceImmediate(`Loaded project ${fileName}.`);
    }
  });

  el("btn-load-sample").addEventListener("click", () => {
    audio.stop();
    const id = el<HTMLSelectElement>("select-sample").value;
    const loaded = createDefaultState(id);
    state = { ...loaded, sonify: { ...state.sonify } };
    activeIndex = -1;
    syncControlValues();
    renderOutputs("none");
    announcer.announceImmediate(`Loaded sample: ${getSampleById(id).name}.`);
  });

  const bindSelect = (id: string, onChange: (val: string) => void, resetIndex: boolean): void => {
    el(id).addEventListener("change", () => {
      onChange(el<HTMLSelectElement>(id).value);
      if (resetIndex) activeIndex = -1;
      renderOutputs("debounced");
    });
  };

  bindSelect(
    "select-chart-type",
    (v) => {
      state.config.chartType = v as ChartState["config"]["chartType"];
    },
    false
  );
  bindSelect(
    "select-palette",
    (v) => {
      state.config.paletteIndex = Number(v) || 0;
    },
    false
  );
  bindSelect(
    "select-x-col",
    (v) => {
      state.config.xCol = Number(v) || 0;
    },
    true
  );
  bindSelect(
    "select-y-col",
    (v) => {
      state.config.yCol = Number(v) || 0;
    },
    true
  );
  bindSelect(
    "select-scale",
    (v) => {
      state.sonify.scaleMode = v === "log" ? "log" : "linear";
    },
    false
  );

  const bindInput = (id: string, onInput: (val: string) => void, resetIndex = false): void => {
    el(id).addEventListener("input", () => {
      onInput(el<HTMLInputElement | HTMLTextAreaElement>(id).value);
      if (resetIndex) activeIndex = -1;
      renderOutputs("debounced");
    });
  };

  bindInput(
    "input-csv",
    (v) => {
      state.rawCsv = v;
    },
    true
  );
  bindInput("chart-title", (v) => {
    state.config.title = v;
  });
  bindInput("chart-alt", (v) => {
    state.config.altSummary = v;
  });
  bindInput("chart-x-unit", (v) => {
    state.config.xUnit = v;
  });
  bindInput("chart-y-unit", (v) => {
    state.config.yUnit = v;
  });
  bindInput("sonify-min-hz", (v) => {
    state.sonify.minHz = Number(v) || 220;
  });
  bindInput("sonify-max-hz", (v) => {
    state.sonify.maxHz = Number(v) || 880;
  });
  bindInput("sonify-step-ms", (v) => {
    state.sonify.stepMs = Number(v) || 260;
  });

  el("btn-play-audio").addEventListener("click", toggleSweep);

  el("chart-stage").addEventListener("click", (evt) => {
    const target = (evt.target as Element | null)?.closest("[data-point-index]");
    if (!target) return;
    const idx = Number(target.getAttribute("data-point-index"));
    if (Number.isInteger(idx)) focusPoint(idx, true);
  });

  el("chart-stage").addEventListener("keydown", (evt) => {
    const keyMap: Record<string, () => void> = {
      ArrowRight: () => focusPoint(activeIndex < 0 ? 0 : activeIndex + 1, true),
      ArrowDown: () => focusPoint(activeIndex < 0 ? 0 : activeIndex + 1, true),
      ArrowLeft: () => focusPoint(activeIndex <= 0 ? 0 : activeIndex - 1, true),
      ArrowUp: () => focusPoint(activeIndex <= 0 ? 0 : activeIndex - 1, true),
      Home: () => focusPoint(0, true),
      End: () => focusPoint(currentPoints.length - 1, true),
      " ": () => focusPoint(Math.max(0, activeIndex), true),
      Enter: () => focusPoint(Math.max(0, activeIndex), true),
      p: toggleSweep,
      P: toggleSweep
    };
    const handler = keyMap[evt.key];
    if (!handler) return;
    evt.preventDefault();
    handler();
  });
}
