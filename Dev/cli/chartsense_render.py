#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_render
# @purpose: Themed single- and multi-series SVG and accessible HTML rendering helpers for ChartSense CLI.
# @depends-on: dataclasses, html, math, typing
# @exports: THEME_SPECS, DASHES, PLOT_X_INSET, CliPoint, CliSeries, contrast_ratio, compute_nice_axis, render_svg_chart, render_html_bundle
"""Zero-dependency SVG & HTML renderer with multi-series, nice ticks, threshold lines & 3 WCAG themes."""

from __future__ import annotations

import html
import math
from dataclasses import dataclass
from typing import Any

PLOT_X_INSET = 16
DASHES = ("", "8 4", "3 3", "10 3 2 3", "5 2")
PATTERNS = ("pat-diag", "pat-dots", "pat-grid", "pat-hstripe", "pat-vstripe")
MARKERS = ("circle", "square", "triangle", "diamond", "cross")

THEME_SPECS: dict[str, dict[str, Any]] = {
    "light": {
        "name": "Light Standard",
        "bg": "#ffffff",
        "ink": "#111827",
        "muted": "#475569",
        "grid": "#e2e8f0",
        "axis": "#111827",
        "outline": "#ffffff",
        "accent": "#ffffff",
        "threshold": "#9E1F36",
        "page_bg": "#ffffff",
        "summary_bg": "#f1f5f9",
        "border": "#cbd5e1",
        "swatches": ("#0072B2", "#D55E00", "#007B5A", "#9E4F7E", "#A66300"),
        "strokes": ("#004B76", "#8C3D00", "#004D38", "#6B3054", "#6E4100"),
    },
    "dark-hc": {
        "name": "Dark High-Contrast",
        "bg": "#0b1020",
        "ink": "#f8fafc",
        "muted": "#cbd5e1",
        "grid": "#334155",
        "axis": "#f8fafc",
        "outline": "#0b1020",
        "accent": "#0b1020",
        "threshold": "#FACC15",
        "page_bg": "#050914",
        "summary_bg": "#131c31",
        "border": "#334155",
        "swatches": ("#56B4E9", "#F0B429", "#38D39F", "#E292D0", "#FF8A5B"),
        "strokes": ("#0E3A52", "#5C4004", "#0B4A35", "#571E4B", "#6B260C"),
    },
    "print-mono": {
        "name": "Print Monochrome",
        "bg": "#ffffff",
        "ink": "#000000",
        "muted": "#333333",
        "grid": "#cbd5e1",
        "axis": "#000000",
        "outline": "#ffffff",
        "accent": "#ffffff",
        "threshold": "#000000",
        "page_bg": "#ffffff",
        "summary_bg": "#f1f5f9",
        "border": "#cbd5e1",
        "swatches": ("#111111", "#262626", "#3D3D3D", "#1F2937", "#4B5563"),
        "strokes": ("#000000", "#000000", "#000000", "#000000", "#000000"),
    },
}


@dataclass(slots=True, frozen=True)
class CliPoint:
    """Single numeric point extracted from CSV/TSV input."""

    index: int
    label: str
    value: float
    source_index: int = 0


@dataclass(slots=True, frozen=True)
class CliSeries:
    """Single named data series aligned to shared category rows."""

    col_index: int
    name: str
    points: list[CliPoint]


def _lum(hex_color: str) -> float:
    clean = hex_color.lstrip("#")
    vals = [int(clean[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in vals]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(hex_a: str, hex_b: str) -> float:
    """Return WCAG relative luminance contrast ratio between two hex colors."""
    la, lb = _lum(hex_a), _lum(hex_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def _format_tick(val: float) -> str:
    if abs(val) >= 1000:
        return f"{val:,.0f}" if val == int(val) else f"{val:,.1f}"
    return f"{val:g}"


def compute_nice_axis(
    raw_min: float,
    raw_max: float,
    is_bar: bool,
    extra_val: float | None = None,
) -> tuple[float, float, list[float]]:
    """Compute clean round Y-axis bounds and 4–6 evenly spaced ticks."""
    min_val = raw_min if math.isfinite(raw_min) else 0.0
    max_val = raw_max if math.isfinite(raw_max) else 1.0
    if extra_val is not None and math.isfinite(extra_val):
        min_val = min(min_val, extra_val)
        max_val = max(max_val, extra_val)
    if is_bar:
        min_val = min(0.0, min_val)
    if max_val <= min_val:
        max_val = min_val + 1.0

    span = max_val - min_val
    base_exp = math.floor(math.log10(span))
    best_in: tuple[float, float, float, float, int] | None = None
    best_fb: tuple[int, float, float, float, int] | None = None

    for exp in (base_exp - 1, base_exp, base_exp + 1):
        scale = 10.0**exp
        for mult in (1.0, 2.0, 2.5, 5.0):
            step = float(f"{mult * scale:.12g}")
            if step <= 0.0 or not math.isfinite(step):
                continue
            nice_min = (
                0.0
                if (is_bar and min_val >= 0.0)
                else math.floor(min_val / step) * step
            )
            nice_max = math.ceil(max_val / step) * step
            if nice_max <= nice_min:
                nice_max = nice_min + step
            tick_count = round((nice_max - nice_min) / step) + 1
            waste = (nice_max - nice_min) / span
            if 4 <= tick_count <= 6 and (best_in is None or waste < best_in[0]):
                best_in = (waste, nice_min, nice_max, step, tick_count)
            dist = abs(tick_count - 5)
            cand_fb = (dist, waste, nice_min, nice_max, tick_count)
            if best_fb is None or cand_fb[:2] < best_fb[:2]:
                best_fb = cand_fb

    if best_in is not None:
        _, nice_min, nice_max, step, tick_count = best_in
    elif best_fb is not None:
        _, _, nice_min, nice_max, tick_count = best_fb
        step = (nice_max - nice_min) / max(1, tick_count - 1)
    else:
        nice_min, nice_max, step, tick_count = min_val, max_val, span / 4.0, 5

    ticks = [float(f"{nice_min + i * step:.12g}") for i in range(tick_count)]
    return float(f"{nice_min:.12g}"), float(f"{nice_max:.12g}"), ticks


def _pattern_xml(idx: int, pat: str, fill: str, stroke: str, accent: str) -> str:
    dom_id = f"pat-s{idx}"
    if pat == "pat-dots":
        body = f'<rect width="10" height="10" fill="{fill}" /><circle cx="5" cy="5" r="2.2" fill="{accent}" fill-opacity="0.78" />'
    elif pat == "pat-grid":
        body = f'<rect width="10" height="10" fill="{fill}" /><path d="M 10 0 L 0 0 0 10" fill="none" stroke="{accent}" stroke-width="1.8" stroke-opacity="0.68" />'
    elif pat == "pat-hstripe":
        body = f'<rect width="8" height="8" fill="{fill}" /><line x1="0" y1="4" x2="8" y2="4" stroke="{accent}" stroke-width="2.2" stroke-opacity="0.7" />'
    elif pat == "pat-vstripe":
        body = f'<rect width="8" height="8" fill="{fill}" /><line x1="4" y1="0" x2="4" y2="8" stroke="{accent}" stroke-width="2.2" stroke-opacity="0.7" />'
    else:
        body = f'<rect width="10" height="10" fill="{fill}" /><line x1="0" y1="0" x2="0" y2="10" stroke="{accent}" stroke-width="2.2" stroke-opacity="0.6" />'
    extra = ' patternTransform="rotate(45)"' if pat == "pat-diag" else ""
    w = 8 if pat in ("pat-hstripe", "pat-vstripe") else 10
    return f'<pattern id="{dom_id}" width="{w}" height="{w}" patternUnits="userSpaceOnUse"{extra}>{body}</pattern>'


def _marker_xml(
    shape: str, cx: float, cy: float, fill: str, outline: str, aria: str
) -> str:
    esc = html.escape(aria, quote=True)
    r = 5.5
    if shape == "square":
        return f'<rect x="{cx - r:.1f}" y="{cy - r:.1f}" width="{r * 2:.1f}" height="{r * 2:.1f}" fill="{fill}" stroke="{outline}" stroke-width="2" aria-label="{esc}" />'
    if shape == "triangle":
        pts = f"{cx:.1f},{cy - r - 1:.1f} {cx + r + 1:.1f},{cy + r:.1f} {cx - r - 1:.1f},{cy + r:.1f}"
        return f'<polygon points="{pts}" fill="{fill}" stroke="{outline}" stroke-width="2" aria-label="{esc}" />'
    if shape == "diamond":
        pts = f"{cx:.1f},{cy - r - 1:.1f} {cx + r + 1:.1f},{cy:.1f} {cx:.1f},{cy + r + 1:.1f} {cx - r - 1:.1f},{cy:.1f}"
        return f'<polygon points="{pts}" fill="{fill}" stroke="{outline}" stroke-width="2" aria-label="{esc}" />'
    if shape == "cross":
        d = f"M {cx - r:.1f} {cy - r:.1f} L {cx + r:.1f} {cy + r:.1f} M {cx + r:.1f} {cy - r:.1f} L {cx - r:.1f} {cy + r:.1f}"
        return f'<g aria-label="{esc}"><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="{outline}" stroke="{fill}" stroke-width="2" /><path d="{d}" stroke="{fill}" stroke-width="2.4" /></g>'
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="{fill}" stroke="{outline}" stroke-width="2" aria-label="{esc}" />'


def _build_legend_xml(
    series_list: list[CliSeries], theme: dict[str, Any], pad_l: int
) -> list[str]:
    if len(series_list) <= 1:
        return []
    legend: list[str] = []
    cx_leg = float(pad_l)
    for i, s in enumerate(series_list):
        lbl = s.name[:19] + "…" if len(s.name) > 20 else s.name
        item_w = min(180.0, max(92.0, 34.0 + len(lbl) * 6.5))
        if cx_leg + item_w > 736.0:
            break
        legend.append(
            f'<rect x="{cx_leg:.1f}" y="60" width="16" height="12" rx="2" fill="url(#pat-s{i})" stroke="{theme["axis"]}" stroke-width="1" />'
            f'<text x="{cx_leg + 24:.1f}" y="70" font-family="system-ui, sans-serif" font-size="11.5" font-weight="600" fill="{theme["ink"]}">{html.escape(lbl, quote=True)}</text>'
        )
        cx_leg += item_w
    return legend


def _build_series_marks(
    series_list: list[CliSeries],
    theme: dict[str, Any],
    chart_type: str,
    cat_count: int,
    pad_l: int,
    pad_t: int,
    plot_w: float,
    plot_h: float,
    min_y: float,
    max_y: float,
    zero_y: float,
) -> list[str]:
    is_multi = len(series_list) > 1
    inner_w = max(40.0, plot_w - PLOT_X_INSET * 2)
    step = plot_w / cat_count
    group_w = min(64.0, step * 0.78)
    gap = 3.0 if is_multi else 0.0
    bar_w = max(6.0, (group_w - gap * (len(series_list) - 1)) / len(series_list))

    marks: list[str] = []
    for s_idx, s in enumerate(series_list):
        color = theme["swatches"][s_idx % 5]
        stroke = theme["strokes"][s_idx % 5]
        marker = MARKERS[s_idx % len(MARKERS)]
        dash = DASHES[s_idx % len(DASHES)]
        line_pts: list[str] = []
        for pt in s.points:
            cy = pad_t + plot_h - ((pt.value - min_y) / (max_y - min_y)) * plot_h
            aria = f"{s.name} · {pt.label}: {pt.value:g}"
            if chart_type == "bar":
                slot_left = (pad_l + step * pt.index + step / 2) - group_w / 2
                bx = slot_left + s_idx * (bar_w + gap)
                top_y, bh = min(cy, zero_y), max(3.0, abs(zero_y - cy))
                marks.append(
                    f'<rect data-series-index="{s_idx}" x="{bx:.1f}" y="{top_y:.1f}" width="{bar_w:.1f}" height="{bh:.1f}" rx="2.5" fill="url(#pat-s{s_idx})" stroke="{stroke}" stroke-width="1.5" aria-label="{html.escape(aria, quote=True)}" />'
                )
            else:
                cx = (
                    pad_l + plot_w / 2
                    if cat_count == 1
                    else pad_l + PLOT_X_INSET + (pt.index / (cat_count - 1)) * inner_w
                )
                line_pts.append(f"{cx:.1f},{cy:.1f}")
                marks.append(_marker_xml(marker, cx, cy, color, theme["outline"], aria))
        if chart_type == "line" and len(line_pts) > 1:
            dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
            marks.insert(
                0,
                f'<polyline fill="none" stroke="{color}" stroke-width="3"{dash_attr} points="{" ".join(line_pts)}" />',
            )
    return marks


def render_svg_chart(
    categories: list[str],
    series_list: list[CliSeries],
    chart_type: str,
    title: str,
    alt: str,
    x_unit: str,
    y_unit: str,
    theme_id: str = "light",
    threshold: float | None = None,
    threshold_label: str = "",
) -> str:
    """Build accessible single- or multi-series SVG using the selected theme."""
    theme = THEME_SPECS.get(theme_id, THEME_SPECS["light"])
    w, h, pad_l, pad_r, pad_b = 760, 432, 76, 28, 72
    safe_title = html.escape(title or "Untitled Chart", quote=True)
    safe_alt = html.escape(alt or "Accessible data chart.", quote=True)
    all_vals = [p.value for s in series_list for p in s.points]
    if not categories or not all_vals:
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-labelledby="cs-title cs-desc" viewBox="0 0 {w} {h}">'
            f'<title id="cs-title">{safe_title}</title><desc id="cs-desc">{safe_alt}</desc>'
            f'<rect width="{w}" height="{h}" fill="{theme["bg"]}" /></svg>'
        )

    pad_t = 92 if len(series_list) > 1 else 66
    plot_w, plot_h = w - pad_l - pad_r, h - pad_t - pad_b
    min_y, max_y, ticks = compute_nice_axis(
        min(all_vals), max(all_vals), chart_type == "bar", threshold
    )
    zero_y = (
        pad_t
        + plot_h
        - ((max(min_y, min(max_y, 0.0)) - min_y) / (max_y - min_y)) * plot_h
    )
    grid_lines = []
    for tick_val in ticks:
        py = pad_t + plot_h - ((tick_val - min_y) / (max_y - min_y)) * plot_h
        grid_lines.append(
            f'<line x1="{pad_l}" y1="{py:.1f}" x2="{w - pad_r}" y2="{py:.1f}" stroke="{theme["grid"]}" stroke-width="1" />'
            f'<text x="{pad_l - 8}" y="{py + 4:.1f}" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" fill="{theme["muted"]}">{html.escape(_format_tick(tick_val), quote=True)}</text>'
        )

    threshold_xml = ""
    if threshold is not None and math.isfinite(threshold):
        ty = pad_t + plot_h - ((threshold - min_y) / (max_y - min_y)) * plot_h
        unit_suffix = f" {y_unit.strip()}" if y_unit.strip() else ""
        label_base = threshold_label.strip() or "Target"
        full_text = f"{label_base}: {_format_tick(threshold)}{unit_suffix}"
        pill_w = min(260.0, max(88.0, len(full_text) * 6.8 + 16.0))
        pill_x = w - pad_r - pill_w - 4.0
        pill_y = ty - 23.0 if ty >= pad_t + 26.0 else ty + 5.0
        esc_full = html.escape(full_text, quote=True)
        threshold_xml = (
            f'  <g class="cs-threshold" aria-label="{esc_full}">'
            f'<line x1="{pad_l}" y1="{ty:.1f}" x2="{w - pad_r}" y2="{ty:.1f}" stroke="{theme["threshold"]}" stroke-width="2.2" stroke-dasharray="10 4 2 4" />'
            f'<rect x="{pill_x:.1f}" y="{pill_y:.1f}" width="{pill_w:.1f}" height="19" rx="4" fill="{theme["bg"]}" fill-opacity="0.92" stroke="{theme["threshold"]}" stroke-width="1" />'
            f'<text x="{pill_x + pill_w - 8.0:.1f}" y="{pill_y + 13.0:.1f}" text-anchor="end" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="{theme["threshold"]}">{esc_full}</text>'
            "</g>"
        )

    patterns = [
        _pattern_xml(
            i,
            PATTERNS[i % len(PATTERNS)],
            theme["swatches"][i % 5],
            theme["strokes"][i % 5],
            theme["accent"],
        )
        for i in range(len(series_list))
    ]
    legend = _build_legend_xml(series_list, theme, pad_l)
    marks = _build_series_marks(
        series_list,
        theme,
        chart_type,
        len(categories),
        pad_l,
        pad_t,
        plot_w,
        plot_h,
        min_y,
        max_y,
        zero_y,
    )

    subtitle = f"{theme['name']} · {len(series_list)} series · {chart_type.upper()}"
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 {w} {h}">',
        f'  <title id="cs-title">{safe_title}</title>',
        f'  <desc id="cs-desc">{safe_alt}</desc>',
        f"  <defs>{''.join(patterns)}</defs>",
        f'  <rect width="{w}" height="{h}" fill="{theme["bg"]}" />',
        f'  <text x="{pad_l}" y="28" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="{theme["ink"]}">{safe_title}</text>',
        f'  <text x="{pad_l}" y="46" font-family="system-ui, sans-serif" font-size="12" fill="{theme["muted"]}">{html.escape(subtitle, quote=True)}</text>',
        f"  {''.join(legend)}",
        f"  {' '.join(grid_lines)}",
        f'  <line x1="{pad_l}" y1="{pad_t}" x2="{pad_l}" y2="{h - pad_b}" stroke="{theme["axis"]}" stroke-width="1.5" />',
        f'  <line x1="{pad_l}" y1="{h - pad_b}" x2="{w - pad_r}" y2="{h - pad_b}" stroke="{theme["axis"]}" stroke-width="1.5" />',
        f"  {' '.join(marks)}",
    ]
    if threshold_xml:
        lines.append(threshold_xml)
    lines.extend(
        [
            f'  <text x="{pad_l + plot_w / 2:.1f}" y="{h - 16}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="{theme["ink"]}">{html.escape(x_unit or "Category", quote=True)}</text>',
            f'  <text x="18" y="{pad_t + plot_h / 2:.1f}" transform="rotate(-90 18 {pad_t + plot_h / 2:.1f})" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="{theme["ink"]}">{html.escape(y_unit or "Value", quote=True)}</text>',
            "</svg>",
        ]
    )
    return "\n".join(lines)


def render_html_bundle(
    categories: list[str],
    series_list: list[CliSeries],
    svg: str,
    title: str,
    alt: str,
    x_unit: str,
    summary: dict[str, Any],
    theme_id: str = "light",
) -> str:
    """Build self-contained themed accessible HTML bundle with multi-column table."""
    theme = THEME_SPECS.get(theme_id, THEME_SPECS["light"])
    headers = (
        f'<th scope="col">{html.escape(x_unit or "Label", quote=True)}</th>'
        + "".join(
            f'<th scope="col">{html.escape(s.name, quote=True)}</th>'
            for s in series_list
        )
    )
    rows: list[str] = []
    for r_idx, cat in enumerate(categories):
        cells = "".join(
            f"<td>{next((f'{p.value:g}' for p in s.points if p.index == r_idx), '—')}</td>"
            for s in series_list
        )
        rows.append(
            f'<tr><th scope="row">{html.escape(cat, quote=True)}</th>{cells}</tr>'
        )
    safe_title = html.escape(title or "Accessible Chart", quote=True)
    safe_alt = html.escape(alt or str(summary.get("sentence", "")), quote=True)
    return "\n".join(
        [
            "<!doctype html>",
            '<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            f"<title>{safe_title}</title>",
            f"<style>body{{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:{theme['ink']};background:{theme['page_bg']}}}figure{{margin:0;border:1px solid {theme['border']};padding:1.25rem;border-radius:10px;background:{theme['bg']}}}p.s{{background:{theme['summary_bg']};padding:.7rem .9rem;border-radius:4px}}table{{width:100%;border-collapse:collapse;margin-top:.75rem}}th,td{{border:1px solid {theme['border']};padding:.4rem .6rem;text-align:left}}footer{{margin-top:1rem;font-size:.85rem;color:{theme['muted']}}}@page{{margin:1in}}@media print{{body{{margin:0;max-width:none;background:#fff!important;color:#000!important;font-family:'Atkinson Hyperlegible','Segoe UI',system-ui,sans-serif;font-size:12pt;line-height:1.55;letter-spacing:.015em}}figure{{border:1.5pt solid #000;break-inside:avoid;background:#fff!important}}p.s,th,td{{background:#fff!important;color:#000!important;border:1pt solid #000}}tr{{break-inside:avoid}}footer{{color:#000!important;border-top:1pt solid #000}}}}</style></head><body>",
            f"<figure>{svg}<figcaption>{safe_alt}</figcaption>",
            f'<p class="s"><strong>Summary:</strong> {html.escape(str(summary.get("sentence", "")), quote=True)}</p>',
            f"<details open><summary>Accessible Data Table ({len(categories)} rows × {len(series_list)} series)</summary>",
            f"<table><thead><tr>{headers}</tr></thead><tbody>{''.join(rows)}</tbody></table></details></figure>",
            "<footer>Generated locally by ChartSense (CommonsCraft Software, autonomously operated by Miles) · MIT License · AS-IS · Zero telemetry.</footer></body></html>",
        ]
    )
