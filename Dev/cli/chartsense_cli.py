#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_cli
# @purpose: Zero-dependency cross-platform CSV/TSV/JSON to accessible SVG + WCAG HTML generator and auditor.
# @depends-on: argparse, csv, html, json, pathlib, re, sys, dataclasses
# @exports: parse_numeric, load_points, compute_summary, build_svg, build_html, evaluate_audit, main
"""Zero-telemetry ChartSense CLI for Windows and Linux."""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

MAX_ROWS = 5000
OKABE_ITO = ("#0072B2", "#D55E00", "#007B5A", "#9E4F7E", "#A66300")


@dataclass(slots=True, frozen=True)
class CliPoint:
    """Single numeric point extracted from CSV/TSV input."""

    index: int
    label: str
    value: float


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


def load_points(
    path: Path,
    x_col: int = 0,
    y_col: int = 1,
) -> tuple[list[str], list[CliPoint], dict[str, Any]]:
    """Load CSV, TSV, or .chartsense.json into headers, points, and metadata."""
    text = path.read_text(encoding="utf-8-sig")
    meta: dict[str, Any] = {}
    if path.suffix.lower() == ".json":
        payload = json.loads(text)
        raw_csv = str(payload.get("rawCsv", ""))
        cfg = payload.get("config", {})
        if isinstance(cfg, dict):
            meta = cfg
            x_col = int(cfg.get("xCol", x_col))
            y_col = int(cfg.get("yCol", y_col))
        text = raw_csv

    delim = _detect_delimiter(text)
    rows = [
        r
        for r in csv.reader(text.splitlines(), delimiter=delim)
        if any(c.strip() for c in r)
    ]
    if not rows:
        return [], [], meta
    headers = [c.strip() or f"Column {i + 1}" for i, c in enumerate(rows[0])]
    points: list[CliPoint] = []
    for raw_row in rows[1 : MAX_ROWS + 1]:
        if y_col >= len(raw_row):
            continue
        val = parse_numeric(raw_row[y_col])
        if val is None:
            continue
        label = (
            raw_row[x_col].strip() if x_col < len(raw_row) else f"Row {len(points) + 1}"
        )
        points.append(
            CliPoint(
                index=len(points), label=label or f"Row {len(points) + 1}", value=val
            )
        )
    return headers, points, meta


def compute_summary(points: list[CliPoint], y_unit: str) -> dict[str, Any]:
    """Compute min, max, mean, direction, and plain-English trend sentence."""
    if not points:
        return {
            "count": 0,
            "direction": "empty",
            "sentence": "No valid numeric rows found.",
        }
    vals = [p.value for p in points]
    low = min(vals)
    high = max(vals)
    mean = sum(vals) / len(vals)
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
) -> str:
    """Build accessible standalone SVG with role=img, title, desc, and pattern fills."""
    w, h, pad_l, pad_r, pad_t, pad_b = 760, 420, 76, 28, 66, 74
    safe_title = html.escape(title or "Untitled Chart", quote=True)
    safe_alt = html.escape(alt or "Accessible data chart.", quote=True)
    color = OKABE_ITO[0]
    if not points:
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-labelledby="cs-title cs-desc" viewBox="0 0 {w} {h}">'
            f'<title id="cs-title">{safe_title}</title><desc id="cs-desc">{safe_alt}</desc>'
            f'<rect width="{w}" height="{h}" fill="#ffffff" /></svg>'
        )

    plot_w, plot_h = w - pad_l - pad_r, h - pad_t - pad_b
    vals = [p.value for p in points]
    min_y = min(0.0, min(vals)) if chart_type == "bar" else min(vals)
    max_y = max(vals) if max(vals) != min_y else min_y + 1.0
    zero_y = (
        pad_t
        + plot_h
        - ((max(min_y, min(max_y, 0.0)) - min_y) / (max_y - min_y)) * plot_h
    )

    marks: list[str] = []
    line_pts: list[str] = []
    step = plot_w / len(points)
    bar_w = max(8.0, min(54.0, step * 0.66))
    for i, pt in enumerate(points):
        cx = (
            pad_l + step * i + step / 2
            if chart_type == "bar"
            else (
                pad_l + plot_w / 2
                if len(points) == 1
                else pad_l + (i / (len(points) - 1)) * plot_w
            )
        )
        cy = pad_t + plot_h - ((pt.value - min_y) / (max_y - min_y)) * plot_h
        lbl = html.escape(pt.label, quote=True)
        if chart_type == "bar":
            top_y, bh = min(cy, zero_y), max(3.0, abs(zero_y - cy))
            marks.append(
                f'<rect x="{cx - bar_w / 2:.1f}" y="{top_y:.1f}" width="{bar_w:.1f}" height="{bh:.1f}" rx="3" fill="url(#pat-diag)" stroke="#004B76" stroke-width="1.5" aria-label="{lbl}: {pt.value:g}" />'
            )
        else:
            line_pts.append(f"{cx:.1f},{cy:.1f}")
            marks.append(
                f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="5.5" fill="{color}" stroke="#ffffff" stroke-width="2" aria-label="{lbl}: {pt.value:g}" />'
            )

    poly = (
        f'<polyline fill="none" stroke="{color}" stroke-width="3" points="{" ".join(line_pts)}" />'
        if chart_type == "line" and len(line_pts) > 1
        else ""
    )
    return "\n".join(
        [
            f'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="cs-title cs-desc" viewBox="0 0 {w} {h}">',
            f'  <title id="cs-title">{safe_title}</title>',
            f'  <desc id="cs-desc">{safe_alt}</desc>',
            '  <defs><pattern id="pat-diag" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#0072B2" /><line x1="0" y1="0" x2="0" y2="10" stroke="#004B76" stroke-width="3" /></pattern></defs>',
            f'  <rect width="{w}" height="{h}" fill="#ffffff" />',
            f'  <text x="{pad_l}" y="28" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="#111827">{safe_title}</text>',
            f'  <line x1="{pad_l}" y1="{pad_t}" x2="{pad_l}" y2="{h - pad_b}" stroke="#111827" stroke-width="1.5" />',
            f'  <line x1="{pad_l}" y1="{h - pad_b}" x2="{w - pad_r}" y2="{h - pad_b}" stroke="#111827" stroke-width="1.5" />',
            f"  {poly}",
            f"  {' '.join(marks)}",
            f'  <text x="{pad_l + plot_w / 2:.1f}" y="{h - 16}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#111827">{html.escape(x_unit or "Category", quote=True)}</text>',
            f'  <text x="18" y="{pad_t + plot_h / 2:.1f}" transform="rotate(-90 18 {pad_t + plot_h / 2:.1f})" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#111827">{html.escape(y_unit or "Value", quote=True)}</text>',
            "</svg>",
        ]
    )


def build_html(
    points: list[CliPoint],
    svg: str,
    title: str,
    alt: str,
    x_unit: str,
    y_unit: str,
    summary: dict[str, Any],
) -> str:
    """Build self-contained accessible HTML bundle with paired table and AS-IS footer."""
    rows_html = "\n".join(
        f'<tr><th scope="row">{html.escape(p.label, quote=True)}</th><td>{p.value:g}</td></tr>'
        for p in points
    )
    safe_title = html.escape(title or "Accessible Chart", quote=True)
    safe_alt = html.escape(alt or str(summary.get("sentence", "")), quote=True)
    return "\n".join(
        [
            "<!doctype html>",
            '<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            f"<title>{safe_title}</title>",
            "<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem;color:#111827}figure{margin:0;border:1px solid #cbd5e1;padding:1.25rem;border-radius:10px}table{width:100%;border-collapse:collapse;margin-top:.75rem}th,td{border:1px solid #cbd5e1;padding:.4rem .6rem;text-align:left}footer{margin-top:1rem;font-size:.85rem;color:#475569}</style></head><body>",
            f"<figure>{svg}<figcaption>{safe_alt}</figcaption>",
            f"<p><strong>Summary:</strong> {html.escape(str(summary.get('sentence', '')), quote=True)}</p>",
            f"<details open><summary>Accessible Data Table ({len(points)} rows)</summary>",
            f'<table><thead><tr><th scope="col">{html.escape(x_unit or "Label", quote=True)}</th><th scope="col">{html.escape(y_unit or "Value", quote=True)}</th></tr></thead><tbody>{rows_html}</tbody></table></details></figure>',
            "<footer>Generated locally by ChartSense (CommonsCraft Software, autonomously operated by Miles) · MIT License · AS-IS · Zero telemetry.</footer></body></html>",
        ]
    )


def evaluate_audit(
    points: list[CliPoint], title: str, alt: str, x_unit: str, y_unit: str
) -> dict[str, Any]:
    """Run strict WCAG metadata and series checks."""
    checks = [
        {"id": "wcag-title", "passed": len(title.strip()) >= 3},
        {"id": "wcag-alt", "passed": len(alt.strip()) >= 16},
        {"id": "wcag-axes", "passed": bool(x_unit.strip()) and bool(y_unit.strip())},
        {"id": "wcag-rows", "passed": len(points) > 0},
    ]
    passed = sum(1 for c in checks if c["passed"])
    return {
        "passedCount": passed,
        "totalCount": len(checks),
        "ready": passed == len(checks),
        "checks": checks,
    }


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
    parser.add_argument("--x-unit", default="")
    parser.add_argument("--y-unit", default="")
    parser.add_argument("--out-svg", type=Path, default=None)
    parser.add_argument("--out-html", type=Path, default=None)
    parser.add_argument("--audit", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    headers, points, meta = load_points(args.input_file, args.x_col, args.y_col)
    chart_type = args.type or str(meta.get("chartType", "bar"))
    title = args.title or str(meta.get("title", args.input_file.stem))
    alt = args.alt or str(meta.get("altSummary", ""))
    x_unit = args.x_unit or str(
        meta.get("xUnit", headers[args.x_col] if args.x_col < len(headers) else "Label")
    )
    y_unit = args.y_unit or str(
        meta.get("yUnit", headers[args.y_col] if args.y_col < len(headers) else "Value")
    )

    summary = compute_summary(points, y_unit)
    svg = build_svg(points, chart_type, title, alt, x_unit, y_unit)
    if args.out_svg:
        args.out_svg.write_text(
            f'<?xml version="1.0" encoding="UTF-8"?>\n{svg}\n', encoding="utf-8"
        )
    if args.out_html:
        args.out_html.write_text(
            build_html(points, svg, title, alt, x_unit, y_unit, summary),
            encoding="utf-8",
        )

    audit = evaluate_audit(points, title, alt, x_unit, y_unit)
    report = {
        "points": len(points),
        "summary": summary,
        "audit": audit,
        "samplePoints": [asdict(p) for p in points[:3]],
    }
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(
            f"ChartSense CLI: {len(points)} points ({summary['direction']}); audit {audit['passedCount']}/{audit['totalCount']}"
        )
    if args.strict and not audit["ready"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
