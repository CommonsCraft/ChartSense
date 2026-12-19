#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_cli
# @purpose: Zero-dependency cross-platform CSV/TSV/JSON to themed multi-series accessible SVG + WCAG HTML CLI.
# @depends-on: argparse, csv, json, pathlib, re, sys, dataclasses, chartsense_render
# @exports: parse_numeric, load_points, load_multi_series, compute_summary, build_svg, build_html, evaluate_audit, main
"""Zero-telemetry ChartSense CLI v0.2.0 for Windows and Linux."""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

from chartsense_render import (
    THEME_SPECS,
    CliPoint,
    CliSeries,
    contrast_ratio,
    render_html_bundle,
    render_svg_chart,
)

MAX_ROWS = 5000
MAX_SERIES = 5
SORT_CHOICES = ("source", "label-asc", "label-desc", "value-asc", "value-desc")
THEME_CHOICES = ("light", "dark-hc", "print-mono")


def parse_numeric(raw: str) -> float | None:
    """Parse numeric strings stripping currency commas/symbols safely."""
    cleaned = raw.strip().replace("$", "").replace("%", "").replace(" ", "")
    cleaned = re.sub(r",(?=\d{3}(?:\D|$))", "", cleaned)
    if not cleaned or not re.fullmatch(r"[-+]?(?:\d+\.?\d*|\.\d+)", cleaned):
        return None
    return float(cleaned)


def _detect_delimiter(text: str) -> str:
    first = text.splitlines()[0] if text.splitlines() else ""
    return "\t" if first.count("\t") > first.count(",") else ","


def _normalize_cols(headers_len: int, x_col: int, y_cols: list[int]) -> list[int]:
    result: list[int] = []
    for col in y_cols:
        if 0 <= col < headers_len and col != x_col and col not in result:
            result.append(col)
            if len(result) >= MAX_SERIES:
                break
    if not result and headers_len > 0:
        fallback = 1 if headers_len > 1 and x_col == 0 else 0
        result.append(fallback)
    return result


def load_multi_series(
    path: Path,
    x_col: int = 0,
    y_cols: list[int] | None = None,
    sort_mode: str = "source",
) -> tuple[list[str], list[str], list[CliSeries], dict[str, Any]]:
    """Load CSV, TSV, or .chartsense.json into headers, categories, series, and metadata."""
    text = path.read_text(encoding="utf-8-sig")
    meta: dict[str, Any] = {}
    chosen_y = list(y_cols) if y_cols else [1]
    if path.suffix.lower() == ".json":
        payload = json.loads(text)
        raw_csv = str(payload.get("rawCsv", ""))
        cfg = payload.get("config", {})
        if isinstance(cfg, dict):
            meta = cfg
            x_col = int(cfg.get("xCol", x_col))
            if y_cols is None:
                primary = int(cfg.get("yCol", 1))
                extras = [
                    int(c) for c in cfg.get("extraYCols", []) if isinstance(c, int)
                ]
                chosen_y = [primary, *extras]
        text = raw_csv

    delim = _detect_delimiter(text)
    rows = [
        r
        for r in csv.reader(text.splitlines(), delimiter=delim)
        if any(c.strip() for c in r)
    ]
    if not rows:
        return [], [], [], meta
    headers = [c.strip() or f"Column {i + 1}" for i, c in enumerate(rows[0])]
    active_cols = _normalize_cols(len(headers), x_col, chosen_y)
    primary_col = active_cols[0]

    aligned: list[tuple[str, float, list[float | None]]] = []
    for raw_row in rows[1 : MAX_ROWS + 1]:
        if primary_col >= len(raw_row):
            continue
        p_val = parse_numeric(raw_row[primary_col])
        if p_val is None:
            continue
        label = (
            raw_row[x_col].strip()
            if x_col < len(raw_row)
            else f"Row {len(aligned) + 1}"
        )
        vals = [
            parse_numeric(raw_row[c]) if c < len(raw_row) else None for c in active_cols
        ]
        aligned.append((label or f"Row {len(aligned) + 1}", p_val, vals))

    eff_sort = (
        sort_mode if sort_mode != "source" else str(meta.get("sortMode", "source"))
    )
    if eff_sort == "label-asc":
        aligned.sort(key=lambda r: r[0].lower())
    elif eff_sort == "label-desc":
        aligned.sort(key=lambda r: r[0].lower(), reverse=True)
    elif eff_sort == "value-asc":
        aligned.sort(key=lambda r: r[1])
    elif eff_sort == "value-desc":
        aligned.sort(key=lambda r: r[1], reverse=True)

    categories = [r[0] for r in aligned]
    series_list: list[CliSeries] = []
    for s_idx, col_idx in enumerate(active_cols):
        pts = [
            CliPoint(index=r_idx, label=row[0], value=row[2][s_idx])
            for r_idx, row in enumerate(aligned)
            if row[2][s_idx] is not None
        ]
        series_list.append(
            CliSeries(col_index=col_idx, name=headers[col_idx], points=pts)
        )
    return headers, categories, series_list, meta


def load_points(
    path: Path, x_col: int = 0, y_col: int = 1
) -> tuple[list[str], list[CliPoint], dict[str, Any]]:
    """Backward-compatible single-series loader returning headers, points, and metadata."""
    headers, _, series_list, meta = load_multi_series(path, x_col, [y_col])
    return headers, (series_list[0].points if series_list else []), meta


def compute_summary(points: list[CliPoint], y_unit: str) -> dict[str, Any]:
    """Compute min, max, mean, direction, and plain-English trend sentence."""
    if not points:
        return {
            "count": 0,
            "direction": "empty",
            "sentence": "No valid numeric rows found.",
        }
    vals = [p.value for p in points]
    low, high, mean = min(vals), max(vals), sum(vals) / len(vals)
    span = max(abs(high - low), 1e-9)
    delta = vals[-1] - vals[0]
    direction = (
        "rising"
        if delta > span * 0.08
        else ("falling" if delta < -span * 0.08 else "steady")
    )
    unit = f" {y_unit.strip()}" if y_unit.strip() else ""
    sentence = (
        f"{len(points)} data points ({direction} overall): low {low:g}{unit}, "
        f"high {high:g}{unit}, mean {mean:.2f}{unit}."
    )
    return {
        "count": len(points),
        "direction": direction,
        "min": low,
        "max": high,
        "mean": mean,
        "sentence": sentence,
    }


def build_svg(
    points: list[CliPoint],
    chart_type: str,
    title: str,
    alt: str,
    x_unit: str,
    y_unit: str,
    theme: str = "light",
) -> str:
    """Backward-compatible single-series SVG builder wrapper."""
    cats = [p.label for p in points]
    s_list = (
        [CliSeries(col_index=1, name=y_unit or "Value", points=points)]
        if points
        else []
    )
    return render_svg_chart(cats, s_list, chart_type, title, alt, x_unit, y_unit, theme)


def build_html(
    points: list[CliPoint],
    svg: str,
    title: str,
    alt: str,
    x_unit: str,
    y_unit: str,
    summary: dict[str, Any],
    theme: str = "light",
) -> str:
    """Backward-compatible single-series HTML bundle wrapper."""
    cats = [p.label for p in points]
    s_list = (
        [CliSeries(col_index=1, name=y_unit or "Value", points=points)]
        if points
        else []
    )
    return render_html_bundle(cats, s_list, svg, title, alt, x_unit, summary, theme)


def evaluate_audit(
    points: list[CliPoint],
    title: str,
    alt: str,
    x_unit: str,
    y_unit: str,
    theme_id: str = "light",
    series_count: int = 1,
) -> dict[str, Any]:
    """Run strict WCAG metadata, row presence, and active theme contrast checks."""
    theme = THEME_SPECS.get(theme_id, THEME_SPECS["light"])
    min_sw = min(
        contrast_ratio(theme["swatches"][i % 5], theme["bg"])
        for i in range(max(1, series_count))
    )
    ink_ratio = contrast_ratio(theme["ink"], theme["bg"])
    checks = [
        {"id": "wcag-title", "passed": len(title.strip()) >= 3},
        {"id": "wcag-alt", "passed": len(alt.strip()) >= 16},
        {"id": "wcag-axes", "passed": bool(x_unit.strip()) and bool(y_unit.strip())},
        {"id": "wcag-rows", "passed": len(points) > 0},
        {"id": "wcag-contrast", "passed": min_sw >= 3.0 and ink_ratio >= 4.5},
    ]
    passed = sum(1 for c in checks if c["passed"])
    return {
        "passedCount": passed,
        "totalCount": len(checks),
        "ready": passed == len(checks),
        "checks": checks,
    }


def _parse_y_cols(raw_y_cols: str, y_col: int) -> list[int] | None:
    if raw_y_cols.strip():
        return [
            int(tok.strip()) for tok in raw_y_cols.split(",") if tok.strip().isdigit()
        ]
    if y_col != 1:
        return [y_col]
    return None


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint returning 0 on success or 1 when --strict audit fails."""
    parser = argparse.ArgumentParser(
        description="ChartSense zero-telemetry accessible chart CLI"
    )
    parser.add_argument(
        "input_file", type=Path, help="Path to .csv, .tsv, or .chartsense.json"
    )
    parser.add_argument("--type", choices=("bar", "line", "scatter"), default="")
    parser.add_argument("--title", default="")
    parser.add_argument("--alt", default="")
    parser.add_argument("--x-col", type=int, default=0)
    parser.add_argument("--y-col", type=int, default=1)
    parser.add_argument(
        "--y-cols", default="", help="Comma-separated Y column indices (max 5)"
    )
    parser.add_argument("--theme", choices=THEME_CHOICES, default="")
    parser.add_argument("--sort", choices=SORT_CHOICES, default="source")
    parser.add_argument("--x-unit", default="")
    parser.add_argument("--y-unit", default="")
    parser.add_argument("--out-svg", type=Path, default=None)
    parser.add_argument("--out-html", type=Path, default=None)
    parser.add_argument("--audit", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    y_cols = _parse_y_cols(args.y_cols, args.y_col)
    headers, categories, series_list, meta = load_multi_series(
        args.input_file, args.x_col, y_cols, args.sort
    )
    chart_type = args.type or str(meta.get("chartType", "bar"))
    theme_id = args.theme or str(meta.get("theme", "light"))
    title = args.title or str(meta.get("title", args.input_file.stem))
    alt = args.alt or str(meta.get("altSummary", ""))
    x_unit = args.x_unit or str(
        meta.get("xUnit", headers[args.x_col] if args.x_col < len(headers) else "Label")
    )
    y_unit = args.y_unit or str(
        meta.get("yUnit", series_list[0].name if series_list else "Value")
    )
    primary_pts = series_list[0].points if series_list else []

    summary = compute_summary(primary_pts, y_unit)
    svg = render_svg_chart(
        categories, series_list, chart_type, title, alt, x_unit, y_unit, theme_id
    )
    if args.out_svg:
        args.out_svg.write_text(
            f'<?xml version="1.0" encoding="UTF-8"?>\n{svg}\n', encoding="utf-8"
        )
    if args.out_html:
        args.out_html.write_text(
            render_html_bundle(
                categories, series_list, svg, title, alt, x_unit, summary, theme_id
            ),
            encoding="utf-8",
        )

    audit = evaluate_audit(
        primary_pts, title, alt, x_unit, y_unit, theme_id, len(series_list)
    )
    report = {
        "points": len(primary_pts),
        "seriesCount": len(series_list),
        "theme": theme_id,
        "summary": summary,
        "audit": audit,
        "samplePoints": [asdict(p) for p in primary_pts[:3]],
    }
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(
            f"ChartSense CLI: {len(primary_pts)} points × {len(series_list)} series "
            f"({summary['direction']}, {theme_id}); audit {audit['passedCount']}/{audit['totalCount']}"
        )
    if args.strict and not audit["ready"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
