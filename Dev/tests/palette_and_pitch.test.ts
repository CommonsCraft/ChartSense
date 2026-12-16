// @module: chartsense.tests.paletteAndPitch
// @purpose: Vitest unit tests verifying Okabe-Ito WCAG contrast ratios and linear/log pitch mapping.
// @depends-on: vitest, chartsense.core.palette, chartsense.features.sonify.pitchMap
// @exports: none

import { describe, expect, it } from "vitest";
import { CHART_BG, CHART_INK, contrastRatio, OKABE_ITO_PALETTE } from "../src/core/palette";
import { formatPointAnnouncement, mapValueToHz } from "../src/features/sonify/pitchMap";

describe("Okabe-Ito palette contrast and pitch mapping", () => {
  it("meets WCAG AA graphical (>=3:1) and ink (>=4.5:1) contrast ratios", () => {
    expect(contrastRatio(CHART_INK, CHART_BG)).toBeGreaterThanOrEqual(4.5);
    for (const swatch of OKABE_ITO_PALETTE) {
      expect(contrastRatio(swatch.hex, CHART_BG)).toBeGreaterThanOrEqual(3.0);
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

  it("formats screen-reader point announcements clearly", () => {
    const msg = formatPointAnnouncement(
      { index: 1, label: "Feb", xNumeric: null, value: 1510, rawRow: ["Feb", "1510"] },
      1,
      8,
      {
        chartType: "bar",
        xCol: 0,
        yCol: 1,
        title: "Checkouts",
        altSummary: "Checkouts by month",
        xUnit: "Month",
        yUnit: "Checkouts",
        paletteIndex: 0
      },
      440
    );
    expect(msg).toContain("Point 2 of 8: Month Feb, 1510 Checkouts (440 Hz).");
  });
});
