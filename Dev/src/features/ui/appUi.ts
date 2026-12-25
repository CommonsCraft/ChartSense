// @module: chartsense.features.ui.appUi
// @purpose: Interactive ChartSense v1.0.0 workbench wiring multi-series CSV parsing, nice ticks, sort-invariant summaries, threshold lines, WAV stems, and keyboard exploration.
// @depends-on: chartsense.core.types, chartsense.core.csvParser, chartsense.core.seriesTransform, chartsense.core.samples, chartsense.core.storage, chartsense.features.chart.svgBuilder, chartsense.features.chart.trendSummary, chartsense.features.chart.wcagAudit, chartsense.features.export.bundleExport, chartsense.features.sonify.pitchMap, chartsense.features.sonify.audioEngine, chartsense.features.ui.announcer, chartsense.features.ui.exportActions, chartsense.features.ui.seriesControls, chartsense.features.ui.shellTemplate
// @exports: mountChartSense

import { parseDelimitedText } from "../../core/csvParser";
import { getSampleById, SAMPLE_DATASETS } from "../../core/samples";
import { extractMultiSeries, normalizeSeriesCols } from "../../core/seriesTransform";
import { createDefaultState, escapeHtml, saveStoredState } from "../../core/storage";
import type {
  ChartState,
  ChartThemeId,
  MultiSeriesDataset,
  ParsedTable,
  SortMode
} from "../../core/types";
import { buildMultiSeriesChartSvg } from "../chart/svgBuilder";
import { computeTrendSummary } from "../chart/trendSummary";
import { evaluateWcagPreflight, renderWcagPanelHtml } from "../chart/wcagAudit";
import { renderMultiSeriesTableHtml } from "../export/bundleExport";
import { createAudioSonifier } from "../sonify/audioEngine";
import { formatPointAnnouncement, mapValueToHz } from "../sonify/pitchMap";
import { createDebouncedAnnouncer } from "./announcer";
import { wireFileActions } from "./exportActions";
import { bindSeriesCompareEvents, renderSeriesCompareBar } from "./seriesControls";
import { buildWorkbenchShellHtml } from "./shellTemplate";

export function mountChartSense(root: HTMLElement, initialState: ChartState): void {
  let state: ChartState = structuredClone(initialState);
  let activePointIndex = -1;
  let activeSeriesIndex = 0;
  let currentTable: ParsedTable = parseDelimitedText(state.rawCsv);
  let currentDataset: MultiSeriesDataset = extractMultiSeries(currentTable, state.config);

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
      const normalized = normalizeSeriesCols(
        table.headers.length,
        state.config.xCol,
        state.config.yCol,
        state.config.extraYCols
      );
      if (normalized.length > 0) {
        state.config.yCol = normalized[0]!;
        state.config.extraYCols = normalized.slice(1);
      }
      xSel.value = String(state.config.xCol);
      ySel.value = String(state.config.yCol);
    }
  };

  const syncActiveSeriesDropdown = (): void => {
    const sel = el<HTMLSelectElement>("select-active-series");
    sel.innerHTML = currentDataset.series
      .map((s, idx) => `<option value="${idx}">${escapeHtml(s.name)}</option>`)
      .join("");
    if (activeSeriesIndex >= currentDataset.series.length) activeSeriesIndex = 0;
    sel.value = String(activeSeriesIndex);
    sel.disabled = currentDataset.series.length <= 1;
  };

  const syncControlValues = (): void => {
    el<HTMLSelectElement>("select-sample").value = state.sampleId;
    el<HTMLSelectElement>("select-chart-type").value = state.config.chartType;
    el<HTMLSelectElement>("select-palette").value = String(state.config.paletteIndex);
    el<HTMLSelectElement>("select-theme").value = state.config.theme;
    el<HTMLSelectElement>("select-sort").value = state.config.sortMode;
    el<HTMLInputElement>("chart-title").value = state.config.title;
    el<HTMLTextAreaElement>("chart-alt").value = state.config.altSummary;
    el<HTMLInputElement>("chart-x-unit").value = state.config.xUnit;
    el<HTMLInputElement>("chart-y-unit").value = state.config.yUnit;
    el<HTMLInputElement>("chart-threshold-value").value =
      state.config.thresholdValue !== null ? String(state.config.thresholdValue) : "";
    el<HTMLInputElement>("chart-threshold-label").value = state.config.thresholdLabel;
    el<HTMLTextAreaElement>("input-csv").value = state.rawCsv;
    el<HTMLSelectElement>("select-scale").value = state.sonify.scaleMode;
    el<HTMLInputElement>("sonify-min-hz").value = String(state.sonify.minHz);
    el<HTMLInputElement>("sonify-max-hz").value = String(state.sonify.maxHz);
    el<HTMLInputElement>("sonify-step-ms").value = String(state.sonify.stepMs);
  };

  const renderOutputs = (announceMode: "none" | "debounced" | "immediate" = "none"): void => {
    currentTable = parseDelimitedText(state.rawCsv);
    syncColumns(currentTable);
    currentDataset = extractMultiSeries(currentTable, state.config);
    if (activePointIndex >= currentDataset.categories.length) {
      activePointIndex = currentDataset.categories.length - 1;
    }
    syncActiveSeriesDropdown();
    renderSeriesCompareBar(el("series-compare-bar"), currentTable, state.config);

    const primarySeries = currentDataset.series[activeSeriesIndex] ?? currentDataset.series[0];
    const summaryPts = primarySeries?.points ?? [];
    const summary = computeTrendSummary(
      summaryPts,
      currentDataset.missingCount,
      state.config.yUnit,
      state.config.sortMode,
      state.config.thresholdValue,
      state.config.thresholdLabel
    );
    const truncNote = currentTable.truncated
      ? ` (Showing first 5,000 of ${currentTable.totalParsedRows} rows.)`
      : "";
    const seriesLabel =
      currentDataset.series.length > 1 && primarySeries ? `${primarySeries.name}: ` : "";

    el("chart-stage").innerHTML = buildMultiSeriesChartSvg(
      currentDataset,
      state.config,
      activePointIndex,
      activeSeriesIndex
    );
    el("trend-summary").textContent = `${seriesLabel}${summary.sentence}${truncNote}`;
    el("table-panel").innerHTML =
      `<h2>Paired Data Table (${currentDataset.categories.length} rows × ${Math.max(1, currentDataset.series.length)} series)</h2>` +
      renderMultiSeriesTableHtml(currentDataset, state.config, activePointIndex, activeSeriesIndex);

    const checks = evaluateWcagPreflight(
      summaryPts,
      state.config,
      state.sonify,
      currentDataset.series,
      currentDataset.missingCount
    );
    el("wcag-panel").innerHTML = renderWcagPanelHtml(checks);
    saveStoredState(state);

    if (announceMode === "debounced" || announceMode === "immediate") {
      const passed = checks.filter((c) => c.passed).length;
      const dirLabel =
        state.config.sortMode === "source"
          ? summary.direction
          : `${summary.direction} in source order; sorted view`;
      const msg = `Chart updated: ${currentDataset.categories.length} rows across ${currentDataset.series.length} series (${dirLabel}). WCAG ${passed}/${checks.length}.`;
      if (announceMode === "immediate") announcer.announceImmediate(msg);
      else announcer.announceDebounced(msg);
    }
  };

  const focusPoint = (nextPtIdx: number, playAudio: boolean, nextSeriesIdx?: number): void => {
    const targetSeriesIdx =
      nextSeriesIdx !== undefined
        ? Math.max(0, Math.min(currentDataset.series.length - 1, nextSeriesIdx))
        : activeSeriesIndex;
    const series = currentDataset.series[targetSeriesIdx];
    if (!series || series.points.length === 0) return;

    activeSeriesIndex = targetSeriesIdx;
    const catMax = currentDataset.categories.length - 1;
    activePointIndex = Math.max(0, Math.min(catMax, nextPtIdx));
    renderOutputs("none");

    const pt = series.points.find((p) => p.index === activePointIndex) ?? series.points[0]!;
    const vals = series.points.map((p) => p.value);
    const { hz } = mapValueToHz(
      pt.value,
      Math.min(...vals),
      Math.max(...vals),
      state.sonify.minHz,
      state.sonify.maxHz,
      state.sonify.scaleMode
    );
    if (playAudio) audio.playTone(hz);
    const seriesArg = currentDataset.series.length > 1 ? series.name : undefined;
    announcer.announceImmediate(
      formatPointAnnouncement(
        pt,
        activePointIndex,
        currentDataset.categories.length,
        state.config,
        hz,
        seriesArg
      )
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
    const activeSeries = currentDataset.series[activeSeriesIndex];
    if (!activeSeries || activeSeries.points.length === 0) return;
    playBtn.textContent = "Stop Sweep (P)";
    const seriesArg = currentDataset.series.length > 1 ? activeSeries.name : undefined;
    audio.startSweep(
      activeSeries.points,
      state.sonify,
      (idx, hz) => {
        const pt = activeSeries.points[idx]!;
        activePointIndex = pt.index;
        renderOutputs("none");
        announcer.announceImmediate(
          formatPointAnnouncement(
            pt,
            pt.index,
            currentDataset.categories.length,
            state.config,
            hz,
            seriesArg
          )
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
    getDataset: () => currentDataset,
    getActiveSeriesIndex: () => activeSeriesIndex,
    onLoadCsv: (csvText, fileName) => {
      state.rawCsv = csvText;
      state.config.extraYCols = [];
      activePointIndex = -1;
      activeSeriesIndex = 0;
      el<HTMLTextAreaElement>("input-csv").value = csvText;
      renderOutputs("immediate");
      announcer.announceImmediate(`Loaded local file ${fileName}.`);
    },
    onLoadProject: (nextState, fileName) => {
      state = nextState;
      activePointIndex = -1;
      activeSeriesIndex = 0;
      syncControlValues();
      renderOutputs("none");
      announcer.announceImmediate(`Loaded project ${fileName}.`);
    }
  });

  bindSeriesCompareEvents(
    el("series-compare-bar"),
    () => currentTable,
    () => state.config,
    (yCol, extraYCols, announceMsg) => {
      state.config.yCol = yCol;
      state.config.extraYCols = extraYCols;
      activeSeriesIndex = 0;
      renderOutputs("none");
      announcer.announceImmediate(announceMsg);
    }
  );

  el("btn-load-sample").addEventListener("click", () => {
    audio.stop();
    const id = el<HTMLSelectElement>("select-sample").value;
    const loaded = createDefaultState(id);
    state = {
      ...loaded,
      config: { ...loaded.config, theme: state.config.theme },
      sonify: { ...state.sonify }
    };
    activePointIndex = -1;
    activeSeriesIndex = 0;
    syncControlValues();
    renderOutputs("none");
    announcer.announceImmediate(`Loaded sample: ${getSampleById(id).name}.`);
  });

  const bindSelect = (id: string, onChange: (val: string) => void, resetIndex: boolean): void => {
    el(id).addEventListener("change", () => {
      onChange(el<HTMLSelectElement>(id).value);
      if (resetIndex) activePointIndex = -1;
      renderOutputs(resetIndex ? "immediate" : "debounced");
    });
  };

  bindSelect(
    "select-chart-type",
    (v) => (state.config.chartType = v as ChartState["config"]["chartType"]),
    false
  );
  bindSelect("select-palette", (v) => (state.config.paletteIndex = Number(v) || 0), false);
  bindSelect("select-theme", (v) => (state.config.theme = v as ChartThemeId), false);
  bindSelect("select-sort", (v) => (state.config.sortMode = v as SortMode), true);
  bindSelect("select-x-col", (v) => (state.config.xCol = Number(v) || 0), true);
  bindSelect("select-y-col", (v) => (state.config.yCol = Number(v) || 0), true);
  bindSelect("select-active-series", (v) => (activeSeriesIndex = Number(v) || 0), false);
  bindSelect(
    "select-scale",
    (v) => (state.sonify.scaleMode = v === "log" ? "log" : "linear"),
    false
  );

  const bindInput = (id: string, onInput: (val: string) => void, resetIndex = false): void => {
    el(id).addEventListener("input", () => {
      onInput(el<HTMLInputElement | HTMLTextAreaElement>(id).value);
      if (resetIndex) activePointIndex = -1;
      renderOutputs("debounced");
    });
  };

  bindInput("input-csv", (v) => (state.rawCsv = v), true);
  bindInput("chart-title", (v) => (state.config.title = v));
  bindInput("chart-alt", (v) => (state.config.altSummary = v));
  bindInput("chart-x-unit", (v) => (state.config.xUnit = v));
  bindInput("chart-y-unit", (v) => (state.config.yUnit = v));
  bindInput("chart-threshold-value", (v) => {
    const trimmed = v.trim();
    if (!trimmed) {
      state.config.thresholdValue = null;
      return;
    }
    const parsed = Number(trimmed);
    state.config.thresholdValue = Number.isFinite(parsed) ? parsed : null;
  });
  bindInput("chart-threshold-label", (v) => (state.config.thresholdLabel = v));
  bindInput("sonify-min-hz", (v) => (state.sonify.minHz = Number(v) || 220));
  bindInput("sonify-max-hz", (v) => (state.sonify.maxHz = Number(v) || 880));
  bindInput("sonify-step-ms", (v) => (state.sonify.stepMs = Number(v) || 260));

  el("btn-play-audio").addEventListener("click", toggleSweep);

  el("chart-stage").addEventListener("click", (evt) => {
    const target = (evt.target as Element | null)?.closest("[data-point-index]");
    if (!target) return;
    const pIdx = Number(target.getAttribute("data-point-index"));
    const sAttr = target.getAttribute("data-series-index");
    const sIdx = sAttr !== null ? Number(sAttr) : activeSeriesIndex;
    if (Number.isInteger(pIdx) && pIdx >= 0) {
      focusPoint(pIdx, true, Number.isInteger(sIdx) ? sIdx : activeSeriesIndex);
    }
  });

  const cycleSeries = (delta: number): void => {
    const count = currentDataset.series.length;
    if (count <= 1) return;
    const next = (activeSeriesIndex + delta + count) % count;
    focusPoint(Math.max(0, activePointIndex), true, next);
  };

  el("chart-stage").addEventListener("keydown", (evt) => {
    const isMulti = currentDataset.series.length > 1;
    const keyMap: Record<string, () => void> = {
      ArrowRight: () => focusPoint(activePointIndex < 0 ? 0 : activePointIndex + 1, true),
      ArrowLeft: () => focusPoint(activePointIndex <= 0 ? 0 : activePointIndex - 1, true),
      ArrowDown: () =>
        isMulti
          ? cycleSeries(1)
          : focusPoint(activePointIndex < 0 ? 0 : activePointIndex + 1, true),
      ArrowUp: () =>
        isMulti
          ? cycleSeries(-1)
          : focusPoint(activePointIndex <= 0 ? 0 : activePointIndex - 1, true),
      s: () => cycleSeries(1),
      S: () => cycleSeries(1),
      Home: () => focusPoint(0, true),
      End: () => focusPoint(currentDataset.categories.length - 1, true),
      " ": () => focusPoint(Math.max(0, activePointIndex), true),
      Enter: () => focusPoint(Math.max(0, activePointIndex), true),
      p: toggleSweep,
      P: toggleSweep
    };
    const handler = keyMap[evt.key];
    if (!handler) return;
    evt.preventDefault();
    handler();
  });
}
