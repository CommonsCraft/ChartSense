#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_batch
# @purpose: Batch directory processing and accessible manifest generation for ChartSense CLI v1.0.0.
# @depends-on: html, json, pathlib, typing, chartsense_audio, chartsense_loader, chartsense_render
# @exports: SUPPORTED_SUFFIXES, discover_batch_inputs, render_batch_index_html, run_batch_directory
"""Zero-dependency batch directory exporter emitting SVG, WCAG HTML, optional WAV, and index manifest."""

from __future__ import annotations

import html
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

from chartsense_audio import write_sonification_wav
from chartsense_loader import load_multi_series
from chartsense_render import render_html_bundle, render_svg_chart

SUPPORTED_SUFFIXES = (".csv", ".tsv", ".json")


def discover_batch_inputs(batch_dir: Path) -> list[Path]:
    """Return sorted non-hidden CSV, TSV, and .chartsense.json files directly inside batch_dir."""
    if not batch_dir.is_dir():
        return []
    files: list[Path] = []
    for entry in sorted(batch_dir.iterdir(), key=lambda p: p.name.lower()):
        if not entry.is_file() or entry.name.startswith("."):
            continue
        lower = entry.name.lower()
        if lower.endswith((".csv", ".tsv", ".chartsense.json")):
            files.append(entry)
    return files


def _clean_stem(path: Path) -> str:
    lower = path.name.lower()
    if lower.endswith(".chartsense.json"):
        return path.name[: -len(".chartsense.json")]
    return path.stem


def render_batch_index_html(entries: list[dict[str, Any]], theme_id: str) -> str:
    """Build self-contained accessible batch manifest page with zero external calls."""
    is_dark = theme_id == "dark-hc"
    bg = "#0b1020" if is_dark else "#ffffff"
    ink = "#f8fafc" if is_dark else "#111827"
    muted = "#cbd5e1" if is_dark else "#475569"
    border = "#334155" if is_dark else "#cbd5e1"
    rows: list[str] = []
    for item in entries:
        status = "PASS" if item["ready"] else "CHECK"
        links = [
            f'<a href="{html.escape(item["htmlFile"], quote=True)}">HTML Bundle</a>',
            f'<a href="{html.escape(item["svgFile"], quote=True)}">SVG</a>',
        ]
        if item.get("wavFile"):
            links.append(
                f'<a href="{html.escape(item["wavFile"], quote=True)}">WAV</a>'
            )
        rows.append(
            "<tr>"
            f'<th scope="row">{html.escape(item["sourceFile"], quote=True)}</th>'
            f"<td>{html.escape(item['title'], quote=True)}</td>"
            f"<td>{item['points']} × {item['seriesCount']}</td>"
            f"<td>{status} ({item['passedCount']}/{item['totalCount']})</td>"
            f"<td>{' · '.join(links)}</td>"
            "</tr>"
        )
    body_rows = "".join(rows)
    return "\n".join(
        [
            "<!doctype html>",
            '<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            "<title>ChartSense Batch Accessibility Report</title>",
            f"<style>body{{font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem;color:{ink};background:{bg};line-height:1.5}}table{{width:100%;border-collapse:collapse;margin-top:1rem}}th,td{{border:1px solid {border};padding:.5rem .7rem;text-align:left}}a{{color:inherit}}.cs-skip{{position:absolute;left:-9999px}}.cs-skip:focus{{position:static;display:inline-block;padding:.4rem .8rem;border:2px solid {ink}}}footer{{margin-top:1.5rem;font-size:.85rem;color:{muted};border-top:1px solid {border};padding-top:.75rem}}@media (forced-colors: active){{th,td,.cs-skip:focus{{border:1px solid CanvasText;forced-color-adjust:auto}}}}</style></head><body>",
            '<a class="cs-skip" href="#batch-table">Skip to batch results table</a>',
            "<main><h1>ChartSense Batch Accessibility Report</h1>",
            f"<p>{len(entries)} file(s) processed locally in theme <code>{html.escape(theme_id, quote=True)}</code>.</p>",
            f'<table id="batch-table"><caption>Generated accessible charts</caption><thead><tr><th scope="col">Source File</th><th scope="col">Title</th><th scope="col">Rows × Series</th><th scope="col">WCAG Audit</th><th scope="col">Outputs</th></tr></thead><tbody>{body_rows}</tbody></table></main>',
            "<footer>Generated locally by ChartSense (CommonsCraft Software, autonomously operated by Miles) · MIT License · AS-IS · Zero telemetry.</footer></body></html>",
        ]
    )


def _process_single_file(
    src: Path,
    out_dir: Path,
    resolve_opts: Callable[..., dict[str, Any]],
    compute_summary_fn: Callable[..., dict[str, Any]],
    evaluate_audit_fn: Callable[..., dict[str, Any]],
    args: Any,
    y_cols: list[int] | None,
) -> dict[str, Any]:
    """Render SVG, WCAG HTML, optional WAV, and audit metadata for one input file."""
    stem = _clean_stem(src)
    headers, categories, series_list, meta = load_multi_series(
        src, args.x_col, y_cols, args.sort
    )
    opts = resolve_opts(args, headers, series_list, meta, src.stem)
    primary_pts = series_list[0].points if series_list else []
    summary = compute_summary_fn(
        primary_pts,
        opts["y_unit"],
        opts["eff_sort"],
        opts["threshold"],
        opts["threshold_label"],
    )
    alt_text = opts["alt"]
    if args.auto_alt and len(alt_text.strip()) < 16:
        alt_text = str(summary.get("sentence", ""))

    svg = render_svg_chart(
        categories,
        series_list,
        opts["chart_type"],
        opts["title"],
        alt_text,
        opts["x_unit"],
        opts["y_unit"],
        opts["theme_id"],
        opts["threshold"],
        opts["threshold_label"],
    )
    svg_name, html_name = f"{stem}.svg", f"{stem}.html"
    (out_dir / svg_name).write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n{svg}\n', encoding="utf-8"
    )
    (out_dir / html_name).write_text(
        render_html_bundle(
            categories,
            series_list,
            svg,
            opts["title"],
            alt_text,
            opts["x_unit"],
            summary,
            opts["theme_id"],
        ),
        encoding="utf-8",
    )
    wav_name = ""
    if args.with_wav:
        wav_name = f"{stem}.wav"
        write_sonification_wav(
            out_dir / wav_name,
            primary_pts,
            opts["scale_mode"],
            opts["min_hz"],
            opts["max_hz"],
            opts["step_ms"],
        )

    audit = evaluate_audit_fn(
        primary_pts,
        opts["title"],
        alt_text,
        opts["x_unit"],
        opts["y_unit"],
        opts["theme_id"],
        len(series_list),
        int(meta.get("_missingCount", 0)),
        opts["min_hz"],
        opts["max_hz"],
    )
    return {
        "sourceFile": src.name,
        "title": opts["title"],
        "points": len(primary_pts),
        "seriesCount": len(series_list),
        "theme": opts["theme_id"],
        "direction": summary["direction"],
        "passedCount": audit["passedCount"],
        "totalCount": audit["totalCount"],
        "ready": audit["ready"],
        "htmlFile": html_name,
        "svgFile": svg_name,
        "wavFile": wav_name,
    }


def run_batch_directory(
    *,
    batch_dir: Path,
    out_dir: Path,
    resolve_opts: Callable[..., dict[str, Any]],
    compute_summary_fn: Callable[..., dict[str, Any]],
    evaluate_audit_fn: Callable[..., dict[str, Any]],
    args: Any,
    y_cols: list[int] | None,
) -> tuple[dict[str, Any], int]:
    """Process every CSV, TSV, and .chartsense.json file in batch_dir into out_dir."""
    inputs = discover_batch_inputs(batch_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    entries = [
        _process_single_file(
            src,
            out_dir,
            resolve_opts,
            compute_summary_fn,
            evaluate_audit_fn,
            args,
            y_cols,
        )
        for src in inputs
    ]
    theme_for_index = args.theme or "light"
    passed_count = sum(1 for e in entries if e["ready"])
    report = {
        "batchDir": str(batch_dir),
        "outDir": str(out_dir),
        "fileCount": len(entries),
        "passedFiles": passed_count,
        "failedFiles": len(entries) - passed_count,
        "entries": entries,
    }
    (out_dir / "batch_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    (out_dir / "index.html").write_text(
        render_batch_index_html(entries, theme_for_index), encoding="utf-8"
    )
    if len(entries) == 0 or (args.strict and passed_count < len(entries)):
        return report, 1
    return report, 0
