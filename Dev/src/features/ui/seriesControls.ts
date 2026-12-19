// @module: chartsense.features.ui.seriesControls
// @purpose: Renders and wires accessible multi-series comparison checkboxes and reorder buttons for ChartSense.
// @depends-on: chartsense.core.types, chartsense.core.storage, chartsense.core.seriesTransform
// @exports: renderSeriesCompareBar, bindSeriesCompareEvents

import { MAX_SERIES, normalizeSeriesCols, reorderSeriesList } from "../../core/seriesTransform";
import { escapeHtml } from "../../core/storage";
import type { ChartConfig, ParsedTable } from "../../core/types";

export function renderSeriesCompareBar(
  container: HTMLElement,
  table: ParsedTable,
  config: ChartConfig
): void {
  const candidates = table.numericColumns.filter((c) => c !== config.xCol);
  if (candidates.length <= 1) {
    container.innerHTML = `<span class="series-hint">Add another numeric column to compare multiple series.</span>`;
    return;
  }

  const activeCols = normalizeSeriesCols(
    table.headers.length,
    config.xCol,
    config.yCol,
    config.extraYCols
  );
  const activeSet = new Set(activeCols);

  const orderedChips = activeCols.map((colIdx, pos) => {
    const name = escapeHtml(table.headers[colIdx]?.trim() || `Column ${colIdx + 1}`);
    const roleTag = pos === 0 ? "Primary" : `#${pos + 1}`;
    const upDisabled = pos === 0 ? " disabled" : "";
    const downDisabled = pos === activeCols.length - 1 ? " disabled" : "";
    return `<div class="series-chip is-selected">
      <label class="series-toggle">
        <input type="checkbox" data-series-col="${colIdx}" checked${activeCols.length === 1 ? " disabled" : ""} />
        <span><strong>${roleTag}:</strong> ${name}</span>
      </label>
      <div class="series-order-btns">
        <button type="button" class="chip-btn" data-move-index="${pos}" data-move-delta="-1" aria-label="Move ${name} earlier"${upDisabled}>&uarr;</button>
        <button type="button" class="chip-btn" data-move-index="${pos}" data-move-delta="1" aria-label="Move ${name} later"${downDisabled}>&darr;</button>
      </div>
    </div>`;
  });

  const inactiveChips = candidates
    .filter((colIdx) => !activeSet.has(colIdx))
    .map((colIdx) => {
      const name = escapeHtml(table.headers[colIdx]?.trim() || `Column ${colIdx + 1}`);
      const capped = activeCols.length >= MAX_SERIES ? " disabled" : "";
      return `<div class="series-chip">
        <label class="series-toggle">
          <input type="checkbox" data-series-col="${colIdx}"${capped} />
          <span>${name}</span>
        </label>
      </div>`;
    });

  container.innerHTML = orderedChips.concat(inactiveChips).join("");
}

export function bindSeriesCompareEvents(
  container: HTMLElement,
  getTable: () => ParsedTable,
  getConfig: () => ChartConfig,
  onUpdate: (yCol: number, extraYCols: number[], announceMsg: string) => void
): void {
  container.addEventListener("change", (evt) => {
    const input = evt.target as HTMLInputElement | null;
    if (!input || input.type !== "checkbox") return;
    const colIdx = Number(input.getAttribute("data-series-col"));
    if (!Number.isInteger(colIdx)) return;

    const table = getTable();
    const cfg = getConfig();
    const active = normalizeSeriesCols(table.headers.length, cfg.xCol, cfg.yCol, cfg.extraYCols);
    let next: number[];
    if (input.checked) {
      next = [...active, colIdx].slice(0, MAX_SERIES);
    } else {
      next = active.filter((c) => c !== colIdx);
      if (next.length === 0) return;
    }
    const label = table.headers[colIdx]?.trim() || `Column ${colIdx + 1}`;
    onUpdate(next[0]!, next.slice(1), `${input.checked ? "Added" : "Removed"} series ${label}.`);
  });

  container.addEventListener("click", (evt) => {
    const btn = (evt.target as Element | null)?.closest<HTMLButtonElement>(
      "button[data-move-index]"
    );
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-move-index"));
    const delta = Number(btn.getAttribute("data-move-delta")) === -1 ? -1 : 1;
    const table = getTable();
    const cfg = getConfig();
    const active = normalizeSeriesCols(table.headers.length, cfg.xCol, cfg.yCol, cfg.extraYCols);
    const next = reorderSeriesList(active, idx, delta);
    const movedName = table.headers[active[idx] ?? 0]?.trim() || "Series";
    onUpdate(next[0]!, next.slice(1), `Reordered ${movedName}.`);
  });
}
