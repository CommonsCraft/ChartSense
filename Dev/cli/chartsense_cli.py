#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_cli
# @purpose: Zero-dependency cross-platform CSV/TSV/JSON to themed multi-series accessible SVG + WCAG HTML CLI.
# @depends-on: argparse, json, math, pathlib, sys, dataclasses, chartsense_audio, chartsense_batch, chartsense_loader, chartsense_render
# @exports: MAX_ROWS, MAX_SERIES, parse_numeric, load_points, load_multi_series, compute_summary, build_svg, build_html, evaluate_audit, main
"""Zero-telemetry ChartSense CLI v1.0.0 for Windows and Linux."""

from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

from chartsense_audio import write_sonification_wav
from chartsense_batch import run_batch_directory
from chartsense_loader import (
    MAX_ROWS,
    MAX_SERIES,
    load_multi_series,
    load_points,
    parse_numeric,
)
from chartsense_render import (
    THEME_SPECS,
    CliPoint,
    CliSeries,
    contrast_ratio,
    render_html_bundle,
    render_svg_chart,
)

SORT_CHOICES = ("source", "label-asc", "label-desc", "value-asc", "value-desc")
THEME_CHOICES = ("light", "dark-hc", "print-mono")
SORT_LABELS = {
    "source": "Source Order",
    "label-asc": "Label A → Z",
    "label-desc": "Label Z → A",
    "value-asc": "Primary Value Low → High",
    "value-desc": "Primary Value High → Low",
}

__all__ = [
    "MAX_ROWS",
    "MAX_SERIES",
    "build_html",
    "build_svg",
    "compute_summary",
    "evaluate_audit",
    "load_multi_series",
    "load_points",
    "main",
    "parse_numeric",
]


def compute_summary(
    points: list[CliPoint],
    y_unit: str,
    sort_mode: str = "source",
    threshold: float | None = None,
    threshold_label: str = "",
) -> dict[str, Any]:
    """Compute min, max, mean, sort-invariant direction, and plain-English trend sentence."""
    if not points:
        return {
            "count": 0,
            "direction": "empty",
            "sentence": "No valid numeric rows found.",
        }
    vals = [p.value for p in points]
    low, high, mean = min(vals), max(vals), sum(vals) / len(vals)
    source_pts = sorted(points, key=lambda p: p.source_index)
    span = max(abs(high - low), 1e-9)
    delta = source_pts[-1].value - source_pts[0].value
    direction = (
        "rising"
        if delta > span * 0.08
        else ("falling" if delta < -span * 0.08 else "steady")
    )
    trimmed_unit = y_unit.strip()
    unit = "%" if trimmed_unit == "%" else (f" {trimmed_unit}" if trimmed_unit else "")
    dir_phrase = (
        f"{direction} overall"
        if sort_mode == "source"
        else f"{direction} overall in source order; displayed sorted by {SORT_LABELS.get(sort_mode, sort_mode)}"
    )
    threshold_note = ""
    if threshold is not None and math.isfinite(threshold):
        above = sum(1 for p in points if p.value >= threshold)
        label_txt = threshold_label.strip() or "target"
        verb = "meets or exceeds" if above == 1 else "meet or exceed"
        threshold_note = (
            f" {above} of {len(points)} {verb} {label_txt} ({threshold:g}{unit})."
        )
    sentence = (
        f"{len(points)} data points ({dir_phrase}): low {low:g}{unit}, "
        f"high {high:g}{unit}, mean {mean:.2f}{unit}.{threshold_note}"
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
    missing_count: int = 0,
    min_hz: float = 220.0,
    max_hz: float = 880.0,
) -> dict[str, Any]:
    """Run strict WCAG metadata, label hygiene, contrast, and audio range checks."""
    theme = THEME_SPECS.get(theme_id, THEME_SPECS["light"])
    min_sw = min(
        contrast_ratio(theme["swatches"][i % 5], theme["bg"])
        for i in range(max(1, series_count))
    )
    ink_ratio = contrast_ratio(theme["ink"], theme["bg"])
    threshold_ratio = contrast_ratio(theme["threshold"], theme["bg"])
    normalized_labels = [p.label.strip().lower() for p in points]
    unique_labels = len(points) > 0 and len(set(normalized_labels)) == len(
        normalized_labels
    )
    audio_ok = 110.0 <= min_hz < max_hz <= 1760.0
    checks = [
        {"id": "wcag-title", "passed": len(title.strip()) >= 3},
        {"id": "wcag-alt", "passed": len(alt.strip()) >= 16},
        {"id": "wcag-axes", "passed": bool(x_unit.strip()) and bool(y_unit.strip())},
        {"id": "wcag-rows", "passed": len(points) > 0},
        {
            "id": "wcag-contrast",
            "passed": min_sw >= 3.0 and ink_ratio >= 4.5 and threshold_ratio >= 4.5,
        },
        {"id": "wcag-audio", "passed": audio_ok and len(points) > 0},
        {"id": "wcag-labels", "passed": unique_labels and missing_count == 0},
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


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="ChartSense zero-telemetry accessible chart CLI"
    )
    parser.add_argument(
        "input_file",
        nargs="?",
        type=Path,
        default=None,
        help="Path to .csv, .tsv, or .chartsense.json",
    )
    parser.add_argument(
        "--batch-dir",
        type=Path,
        default=None,
        help="Process CSV, TSV, and .chartsense.json files in dir",
    )
    parser.add_argument(
        "--out-dir", type=Path, default=None, help="Output directory for --batch-dir"
    )
    parser.add_argument(
        "--with-wav", action="store_true", help="Emit PCM WAV stems in batch mode"
    )
    parser.add_argument(
        "--auto-alt",
        action="store_true",
        help="Populate missing alt summaries from trend text in batch mode",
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
    parser.add_argument("--threshold", type=float, default=None)
    parser.add_argument("--threshold-label", default="")
    parser.add_argument("--out-svg", type=Path, default=None)
    parser.add_argument("--out-html", type=Path, default=None)
    parser.add_argument("--out-wav", type=Path, default=None)
    parser.add_argument("--scale", choices=("linear", "log"), default="")
    parser.add_argument("--min-hz", type=float, default=None)
    parser.add_argument("--max-hz", type=float, default=None)
    parser.add_argument("--step-ms", type=int, default=None)
    parser.add_argument("--audit", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--json", action="store_true")
    return parser


def _resolve_cli_options(
    args: argparse.Namespace,
    headers: list[str],
    series_list: list[CliSeries],
    meta: dict[str, Any],
    fallback_stem: str = "",
) -> dict[str, Any]:
    meta_threshold = meta.get("thresholdValue")
    threshold = (
        args.threshold
        if args.threshold is not None
        else (
            float(meta_threshold)
            if isinstance(meta_threshold, (int, float))
            and not isinstance(meta_threshold, bool)
            else None
        )
    )
    sonify_meta = (
        meta.get("_sonify", {}) if isinstance(meta.get("_sonify"), dict) else {}
    )
    default_title = fallback_stem or (
        args.input_file.stem if args.input_file else "Chart"
    )
    return {
        "eff_sort": str(meta.get("_effectiveSort", args.sort)),
        "chart_type": args.type or str(meta.get("chartType", "bar")),
        "theme_id": args.theme or str(meta.get("theme", "light")),
        "title": args.title or str(meta.get("title", default_title)),
        "alt": args.alt or str(meta.get("altSummary", "")),
        "x_unit": args.x_unit
        or str(
            meta.get(
                "xUnit", headers[args.x_col] if args.x_col < len(headers) else "Label"
            )
        ),
        "y_unit": args.y_unit
        or str(meta.get("yUnit", series_list[0].name if series_list else "Value")),
        "threshold": threshold,
        "threshold_label": args.threshold_label or str(meta.get("thresholdLabel", "")),
        "scale_mode": args.scale or str(sonify_meta.get("scaleMode", "linear")),
        "min_hz": (
            args.min_hz
            if args.min_hz is not None
            else float(sonify_meta.get("minHz", 220.0))
        ),
        "max_hz": (
            args.max_hz
            if args.max_hz is not None
            else float(sonify_meta.get("maxHz", 880.0))
        ),
        "step_ms": (
            args.step_ms
            if args.step_ms is not None
            else int(sonify_meta.get("stepMs", 260))
        ),
    }


def _run_batch_arg_mode(args: argparse.Namespace, y_cols: list[int] | None) -> int:
    if args.out_dir is None:
        print("Error: --batch-dir requires --out-dir.", file=sys.stderr)
        return 2
    report, code = run_batch_directory(
        batch_dir=args.batch_dir,
        out_dir=args.out_dir,
        resolve_opts=_resolve_cli_options,
        compute_summary_fn=compute_summary,
        evaluate_audit_fn=evaluate_audit,
        args=args,
        y_cols=y_cols,
    )
    print(
        json.dumps(report, indent=2)
        if args.json
        else f"ChartSense Batch CLI: {report['fileCount']} file(s) -> {report['passedFiles']} passed, {report['failedFiles']} flagged"
    )
    return code


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint returning 0 on success or 1 when arguments or --strict audit fail."""
    args = _build_arg_parser().parse_args(argv)
    y_cols = _parse_y_cols(args.y_cols, args.y_col)
    if args.batch_dir is not None:
        return _run_batch_arg_mode(args, y_cols)
    if args.input_file is None:
        print("Error: provide an input file or --batch-dir.", file=sys.stderr)
        return 2

    headers, categories, series_list, meta = load_multi_series(
        args.input_file, args.x_col, y_cols, args.sort
    )
    opts = _resolve_cli_options(args, headers, series_list, meta, args.input_file.stem)
    primary_pts = series_list[0].points if series_list else []

    summary = compute_summary(
        primary_pts,
        opts["y_unit"],
        opts["eff_sort"],
        opts["threshold"],
        opts["threshold_label"],
    )
    svg = render_svg_chart(
        categories,
        series_list,
        opts["chart_type"],
        opts["title"],
        opts["alt"],
        opts["x_unit"],
        opts["y_unit"],
        opts["theme_id"],
        opts["threshold"],
        opts["threshold_label"],
    )
    if args.out_svg:
        args.out_svg.write_text(
            f'<?xml version="1.0" encoding="UTF-8"?>\n{svg}\n', encoding="utf-8"
        )
    if args.out_html:
        args.out_html.write_text(
            render_html_bundle(
                categories,
                series_list,
                svg,
                opts["title"],
                opts["alt"],
                opts["x_unit"],
                summary,
                opts["theme_id"],
            ),
            encoding="utf-8",
        )
    if args.out_wav:
        write_sonification_wav(
            args.out_wav,
            primary_pts,
            opts["scale_mode"],
            opts["min_hz"],
            opts["max_hz"],
            opts["step_ms"],
        )

    audit = evaluate_audit(
        primary_pts,
        opts["title"],
        opts["alt"],
        opts["x_unit"],
        opts["y_unit"],
        opts["theme_id"],
        len(series_list),
        int(meta.get("_missingCount", 0)),
        opts["min_hz"],
        opts["max_hz"],
    )
    report = {
        "points": len(primary_pts),
        "seriesCount": len(series_list),
        "theme": opts["theme_id"],
        "summary": summary,
        "audit": audit,
        "samplePoints": [asdict(p) for p in primary_pts[:3]],
    }
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(
            f"ChartSense CLI: {len(primary_pts)} points × {len(series_list)} series "
            f"({summary['direction']}, {opts['theme_id']}); audit {audit['passedCount']}/{audit['totalCount']}"
        )
    if args.strict and not audit["ready"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
