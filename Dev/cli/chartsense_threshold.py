#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_threshold
# @purpose: Collision-aware SVG threshold reference line and pill callout helper for ChartSense CLI.
# @depends-on: html, math, typing
# @exports: render_threshold_xml
"""Collision-aware threshold pill placement avoiding plotted markers and line segments."""

from __future__ import annotations

import html
import math
from typing import Any


def _format_tick(val: float) -> str:
    if abs(val) >= 1000:
        return f"{val:,.0f}" if val == int(val) else f"{val:,.1f}"
    return f"{val:g}"


def _pill_score(
    px: float,
    py: float,
    pill_w: float,
    pill_h: float,
    series_xy: list[list[tuple[float, float]]],
    chart_type: str,
    pad_t: int,
    h: int,
    pad_b: int,
) -> int:
    penalty = 1000 if (py < pad_t + 2.0 or py + pill_h > h - pad_b - 2.0) else 0

    for pts_xy in series_xy:
        for cx, cy in pts_xy:
            if px - 6 <= cx <= px + pill_w + 6 and py - 6 <= cy <= py + pill_h + 6:
                penalty += 100

        if chart_type != "line":
            continue

        for i in range(len(pts_xy) - 1):
            x1, y1 = pts_xy[i]
            x2, y2 = pts_xy[i + 1]
            for t in range(9):
                f = t / 8.0
                sx, sy = x1 + (x2 - x1) * f, y1 + (y2 - y1) * f
                if px - 4 <= sx <= px + pill_w + 4 and py - 4 <= sy <= py + pill_h + 4:
                    penalty += 10

    return penalty


def render_threshold_xml(
    *,
    series_list: list[Any],
    theme: dict[str, Any],
    chart_type: str,
    cat_count: int,
    y_unit: str,
    threshold: float | None,
    threshold_label: str,
    w: int,
    h: int,
    pad_l: int,
    pad_r: int,
    pad_t: int,
    pad_b: int,
    min_y: float,
    max_y: float,
    plot_x_inset: int = 16,
) -> str:
    """Return collision-aware <g class='cs-threshold'> SVG XML or empty string."""
    if threshold is None or not math.isfinite(threshold):
        return ""

    plot_w, plot_h = w - pad_l - pad_r, h - pad_t - pad_b
    ty = pad_t + plot_h - ((threshold - min_y) / (max_y - min_y)) * plot_h
    trimmed_unit = y_unit.strip()
    unit_suffix = (
        "%" if trimmed_unit == "%" else (f" {trimmed_unit}" if trimmed_unit else "")
    )
    label_base = threshold_label.strip() or "Target"
    full_text = f"{label_base}: {_format_tick(threshold)}{unit_suffix}"

    pill_w = min(260.0, max(88.0, len(full_text) * 6.0 + 14.0))
    pill_h = 19.0
    min_x, max_x = pad_l + 10.0, max(pad_l + 10.0, w - pad_r - pill_w - 4.0)
    above_y, below_y = ty - 24.0, ty + 6.0
    inner_w = max(40.0, plot_w - plot_x_inset * 2)

    series_xy = [
        [
            (
                pad_l + (plot_w / cat_count) * pt.index + (plot_w / cat_count) / 2
                if chart_type == "bar"
                else (
                    pad_l + plot_w / 2
                    if cat_count == 1
                    else pad_l + plot_x_inset + (pt.index / (cat_count - 1)) * inner_w
                ),
                pad_t + plot_h - ((pt.value - min_y) / (max_y - min_y)) * plot_h,
            )
            for pt in s.points
        ]
        for s in series_list
    ]

    prefer_above = ty >= pad_t + 26.0
    cands = [
        (max_x, above_y if prefer_above else below_y),
        (min_x, above_y if prefer_above else below_y),
        (max_x, below_y if prefer_above else above_y),
        (min_x, below_y if prefer_above else above_y),
    ]
    pill_x, pill_y = min(
        cands,
        key=lambda c: _pill_score(
            c[0], c[1], pill_w, pill_h, series_xy, chart_type, pad_t, h, pad_b
        ),
    )

    esc_full = html.escape(full_text, quote=True)
    return (
        f'  <g class="cs-threshold" aria-label="{esc_full}">'
        f'<line x1="{pad_l}" y1="{ty:.1f}" x2="{w - pad_r}" y2="{ty:.1f}" '
        f'stroke="{theme["threshold"]}" stroke-width="2.2" stroke-dasharray="10 4 2 4" />'
        f'<rect x="{pill_x:.1f}" y="{pill_y:.1f}" width="{pill_w:.1f}" height="{pill_h:.0f}" '
        f'rx="4" fill="{theme["bg"]}" fill-opacity="0.96" stroke="{theme["threshold"]}" stroke-width="1" />'
        f'<text x="{pill_x + pill_w - 8.0:.1f}" y="{pill_y + 13.0:.1f}" text-anchor="end" '
        f'font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" '
        f'fill="{theme["threshold"]}">{esc_full}</text>'
        "</g>"
    )
