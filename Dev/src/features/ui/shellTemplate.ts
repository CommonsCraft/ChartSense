// @module: chartsense.features.ui.shellTemplate
// @purpose: Static accessible workbench HTML shell template for ChartSense v1.0.0.
// @depends-on: none
// @exports: buildWorkbenchShellHtml

export function buildWorkbenchShellHtml(sampleOptionsHtml: string): string {
  return `
    <header class="studio-header">
      <div class="wrap">
        <div>
          <p class="eyebrow">CommonsCraft Software · MIT · Zero Telemetry</p>
          <h1>ChartSense</h1>
          <p class="subtitle">Local-first accessible SVG chart builder with 8 civic templates, multi-series comparisons, threshold reference lines, tactile print &amp; forced-colors exports, paired HTML data tables, and offline WAV sonification.</p>
        </div>
        <div class="header-actions">
          <button type="button" id="btn-export-html" class="btn btn-primary">Export WCAG HTML</button>
          <button type="button" id="btn-export-svg" class="btn">Export SVG</button>
          <button type="button" id="btn-export-json" class="btn">Save JSON</button>
          <label class="btn file-btn">
            <span>Load JSON</span>
            <input id="input-import-json" type="file" accept="application/json,.json" hidden />
          </label>
        </div>
      </div>
    </header>

    <main id="editor-main" class="wrap layout">
      <section class="panel" aria-label="Data source and chart settings">
        <div class="controls-grid">
          <label class="field-label field-span-2">
            <span>Sample civic dataset</span>
            <div class="inline-row">
              <select id="select-sample">${sampleOptionsHtml}</select>
              <button type="button" id="btn-load-sample" class="btn">Load</button>
            </div>
          </label>

          <label class="field-label">
            <span>Chart type</span>
            <select id="select-chart-type">
              <option value="bar">Bar (grouped pattern + fill)</option>
              <option value="line">Line (dash + marker)</option>
              <option value="scatter">Scatter (marker shape)</option>
            </select>
          </label>

          <label class="field-label">
            <span>Export &amp; preview theme</span>
            <select id="select-theme">
              <option value="light">Light Standard (Okabe-Ito)</option>
              <option value="dark-hc">Dark High-Contrast</option>
              <option value="print-mono">Print Monochrome (B&amp;W)</option>
            </select>
          </label>

          <label class="field-label">
            <span>X / Category column</span>
            <select id="select-x-col"></select>
          </label>

          <label class="field-label">
            <span>Primary Y column</span>
            <select id="select-y-col"></select>
          </label>

          <label class="field-label">
            <span>Row sort order</span>
            <select id="select-sort">
              <option value="source">Source Order</option>
              <option value="label-asc">Label (A &rarr; Z)</option>
              <option value="label-desc">Label (Z &rarr; A)</option>
              <option value="value-asc">Primary Value (Low &rarr; High)</option>
              <option value="value-desc">Primary Value (High &rarr; Low)</option>
            </select>
          </label>

          <label class="field-label">
            <span>Start palette swatch</span>
            <select id="select-palette">
              <option value="0">Slot 1 (Blue / Sky / Diag)</option>
              <option value="1">Slot 2 (Vermilion / Amber / Dots)</option>
              <option value="2">Slot 3 (Green / Mint / Grid)</option>
              <option value="3">Slot 4 (Purple / Orchid / H-Stripe)</option>
              <option value="4">Slot 5 (Amber / Coral / V-Stripe)</option>
            </select>
          </label>
        </div>

        <div class="meta-grid">
          <label class="field-label field-span-2">
            <span>Chart title</span>
            <input id="chart-title" type="text" />
          </label>
          <label class="field-label">
            <span>X-axis unit</span>
            <input id="chart-x-unit" type="text" />
          </label>
          <label class="field-label">
            <span>Y-axis unit</span>
            <input id="chart-y-unit" type="text" />
          </label>
          <label class="field-label field-span-2">
            <span>Threshold / target value (optional)</span>
            <input id="chart-threshold-value" type="number" step="any" placeholder="e.g. 4000" />
          </label>
          <label class="field-label field-span-2">
            <span>Threshold label (optional)</span>
            <input id="chart-threshold-label" type="text" placeholder="e.g. Civic Solar Goal" />
          </label>
        </div>

        <fieldset class="compare-fieldset">
          <legend>Compare &amp; reorder numeric series (up to 5)</legend>
          <div id="series-compare-bar" class="series-compare-bar"></div>
        </fieldset>

        <div class="data-input-grid">
          <label class="field-label">
            <span>Paste CSV or TSV (up to 5,000 rows, zero server upload)</span>
            <textarea id="input-csv" rows="6" spellcheck="false"></textarea>
          </label>
          <div class="side-stack">
            <label class="field-label">
              <span>Alt text / takeaway summary</span>
              <textarea id="chart-alt" rows="3"></textarea>
            </label>
            <label class="btn file-btn">
              <span>Import .csv / .tsv File</span>
              <input id="input-csv-file" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" hidden />
            </label>
          </div>
        </div>
      </section>

      <section class="panel" aria-label="Interactive chart preview and audio sonification">
        <div class="audio-bar">
          <button type="button" id="btn-play-audio" class="btn btn-primary">Play Audio Sweep (P)</button>
          <button type="button" id="btn-export-wav" class="btn">Export Audio (.wav)</button>
          <label class="inline-field series-select-field">
            <span>Active series</span>
            <select id="select-active-series"></select>
          </label>
          <label class="inline-field">
            <span>Scale</span>
            <select id="select-scale">
              <option value="linear">Linear Hz</option>
              <option value="log">Log Hz</option>
            </select>
          </label>
          <label class="inline-field">
            <span>Min Hz</span>
            <input id="sonify-min-hz" type="number" min="110" max="1400" step="10" />
          </label>
          <label class="inline-field">
            <span>Max Hz</span>
            <input id="sonify-max-hz" type="number" min="160" max="1760" step="10" />
          </label>
          <label class="inline-field">
            <span>Step ms</span>
            <input id="sonify-step-ms" type="number" min="120" max="1000" step="20" />
          </label>
        </div>

        <p id="status-banner" class="status-line" role="status" aria-live="polite">
          Ready. Focus the chart and use Left/Right arrows for points, Up/Down arrows (or S) for series, Home/End, or Space to replay chime.
        </p>

        <div id="chart-stage" class="chart-stage" tabindex="0" aria-label="Interactive accessible chart. Use Left and Right arrows to step through points, Up and Down arrows or S to switch series, Space to replay chime, and P to play sweep."></div>
        <p id="trend-summary" class="summary-callout"></p>
      </section>

      <section id="table-panel" class="panel" aria-label="Paired accessible HTML data table"></section>
      <section id="wcag-panel" class="panel" aria-label="WCAG 2.2 AA preflight checklist"></section>
    </main>

    <footer class="studio-footer">
      <div class="wrap">
        <p>
          <strong>CommonsCraft Software</strong> is autonomously operated by <strong>Miles</strong>.
          ChartSense runs 100% locally in your browser with zero accounts, zero uploads, and zero telemetry, provided strictly <strong>AS-IS</strong> under the <strong>MIT</strong> license. Authors remain responsible for verifying source data accuracy.
        </p>
      </div>
    </footer>
  `;
}
