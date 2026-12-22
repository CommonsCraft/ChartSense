// @module: chartsense.tests.paletteAndPitch
// @purpose: Vitest unit tests verifying WCAG contrast ratios across all 3 chart themes and linear/log pitch mapping.
// @depends-on: vitest, chartsense.core.palette, chartsense.features.sonify.pitchMap
// @exports: none

import { describe, expect, it } from "vitest";
import {
  CHART_BG,
  CHART_INK,
  CHART_THEMES,
  contrastRatio,
  OKABE_ITO_PALETTE
} from "../src/core/palette";
import { formatPointAnnouncement, mapValueToHz } from "../src/features/sonify/pitchMap";
import { buildSonificationWav, WAV_SAMPLE_RATE } from "../src/features/sonify/wavExport";

describe("Multi-theme contrast and pitch mapping", () => {
  it("meets WCAG AA graphical (>=3:1) and ink (>=4.5:1) contrast ratios across all 3 themes", () => {
    expect(contrastRatio(CHART_INK, CHART_BG)).toBeGreaterThanOrEqual(4.5);
    for (const swatch of OKABE_ITO_PALETTE) {
      expect(contrastRatio(swatch.hex, CHART_BG)).toBeGreaterThanOrEqual(3.0);
    }
    for (const theme of Object.values(CHART_THEMES)) {
      expect(contrastRatio(theme.ink, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.muted, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.threshold, theme.bg)).toBeGreaterThanOrEqual(4.5);
      for (const swatch of theme.swatches) {
        expect(contrastRatio(swatch.hex, theme.bg)).toBeGreaterThanOrEqual(3.0);
      }
    }
  });

  it("maps linear and logarithmic values into safe frequency bounds", () => {
    const low = mapValueToHz(10, 10, 1000, 220, 880, "linear");
    const midLog = mapValueToHz(100, 10, 1000, 220, 880, "log");
    const high = mapValueToHz(1000, 10, 1000, 220, 880, "log");
    expect(low.hz).toBe(220);
    expect(midLog.hz).toBe(550);
    expect(midLog.usedLinearFallback).toBe(false);
    expect(high.hz).toBe(880);
  });

  it("handles flat series and non-positive log fallback safely", () => {
    const flat = mapValueToHz(50, 50, 50, 220, 880, "linear");
    expect(flat.hz).toBe(550);

    const negLog = mapValueToHz(-5, -10, 10, 220, 880, "log");
    expect(negLog.usedLinearFallback).toBe(true);
    expect(negLog.hz).toBe(385);
  });

  it("formats single- and multi-series screen-reader point announcements clearly", () => {
    const baseCfg = {
      chartType: "bar" as const,
      xCol: 0,
      yCol: 1,
      extraYCols: [],
      title: "Checkouts",
      altSummary: "Checkouts by month",
      xUnit: "Month",
      yUnit: "Checkouts",
      paletteIndex: 0,
      theme: "light" as const,
      sortMode: "source" as const,
      thresholdValue: null,
      thresholdLabel: ""
    };
    const msg = formatPointAnnouncement(
      { index: 1, label: "Feb", xNumeric: null, value: 1510, rawRow: ["Feb", "1510"] },
      1,
      8,
      baseCfg,
      440
    );
    expect(msg).toContain("Point 2 of 8: Month Feb, 1510 Checkouts (440 Hz).");

    const multiMsg = formatPointAnnouncement(
      { index: 1, label: "Feb", xNumeric: null, value: 2410, rawRow: ["Feb", "2410"] },
      1,
      10,
      { ...baseCfg, yUnit: "kWh" },
      312,
      "Generated kWh"
    );
    expect(multiMsg).toBe("Series Generated kWh · Point 2 of 10: Month Feb, 2410 kWh (312 Hz).");
  });

  it("synthesizes a valid non-silent 16-bit mono PCM WAV sonification stem", () => {
    const pts = [
      { index: 0, label: "Jan", xNumeric: null, value: 100, rawRow: [] },
      { index: 1, label: "Feb", xNumeric: null, value: 250, rawRow: [] },
      { index: 2, label: "Mar", xNumeric: null, value: 400, rawRow: [] }
    ];
    const wav = buildSonificationWav(pts, {
      scaleMode: "linear",
      minHz: 220,
      maxHz: 880,
      stepMs: 250
    });
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const magic = String.fromCharCode(...wav.slice(0, 4));
    const waveId = String.fromCharCode(...wav.slice(8, 12));
    expect(magic).toBe("RIFF");
    expect(waveId).toBe("WAVE");
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(WAV_SAMPLE_RATE);
    expect(view.getUint16(34, true)).toBe(16);

    const expectedSamples = 3 * Math.round((WAV_SAMPLE_RATE * 250) / 1000);
    expect(view.getUint32(40, true)).toBe(expectedSamples * 2);

    let peak = 0;
    for (let offset = 44; offset + 1 < wav.byteLength; offset += 2) {
      peak = Math.max(peak, Math.abs(view.getInt16(offset, true)));
    }
    expect(peak).toBeGreaterThan(1000);

    const emptyWav = buildSonificationWav([], {
      scaleMode: "linear",
      minHz: 220,
      maxHz: 880,
      stepMs: 250
    });
    expect(String.fromCharCode(...emptyWav.slice(0, 4))).toBe("RIFF");
    expect(emptyWav.byteLength).toBeGreaterThan(44);
  });
});
