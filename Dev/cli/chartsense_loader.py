#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_loader
# @purpose: CSV, TSV, and .chartsense.json parsing, column normalization, and row sorting helpers for ChartSense CLI.
# @depends-on: csv, json, pathlib, re, typing, chartsense_render
# @exports: MAX_ROWS, MAX_SERIES, parse_numeric, load_multi_series, load_points
"""Zero-dependency CSV/TSV/JSON dataset loader preserving source row order."""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path
from typing import Any

from chartsense_render import CliPoint, CliSeries

MAX_ROWS = 5000
MAX_SERIES = 5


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
        sonify_cfg = payload.get("sonify", {})
        if isinstance(cfg, dict):
            meta = dict(cfg)
            x_col = int(cfg.get("xCol", x_col))
            if y_cols is None:
                primary = int(cfg.get("yCol", 1))
                extras = [
                    int(c) for c in cfg.get("extraYCols", []) if isinstance(c, int)
                ]
                chosen_y = [primary, *extras]
        if isinstance(sonify_cfg, dict):
            meta["_sonify"] = sonify_cfg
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

    aligned: list[tuple[int, str, float, list[float | None]]] = []
    missing_count = 0
    for raw_row in rows[1 : MAX_ROWS + 1]:
        if primary_col >= len(raw_row):
            missing_count += 1
            continue
        p_val = parse_numeric(raw_row[primary_col])
        if p_val is None:
            missing_count += 1
            continue
        label = (
            raw_row[x_col].strip()
            if x_col < len(raw_row)
            else f"Row {len(aligned) + 1}"
        )
        vals = [
            parse_numeric(raw_row[c]) if c < len(raw_row) else None for c in active_cols
        ]
        aligned.append((len(aligned), label or f"Row {len(aligned) + 1}", p_val, vals))

    eff_sort = (
        sort_mode if sort_mode != "source" else str(meta.get("sortMode", "source"))
    )
    if eff_sort == "label-asc":
        aligned.sort(key=lambda r: r[1].lower())
    elif eff_sort == "label-desc":
        aligned.sort(key=lambda r: r[1].lower(), reverse=True)
    elif eff_sort == "value-asc":
        aligned.sort(key=lambda r: r[2])
    elif eff_sort == "value-desc":
        aligned.sort(key=lambda r: r[2], reverse=True)

    categories = [r[1] for r in aligned]
    series_list: list[CliSeries] = []
    for s_idx, col_idx in enumerate(active_cols):
        pts = [
            CliPoint(
                index=r_idx,
                label=row[1],
                value=row[3][s_idx],
                source_index=row[0],
            )
            for r_idx, row in enumerate(aligned)
            if row[3][s_idx] is not None
        ]
        series_list.append(
            CliSeries(col_index=col_idx, name=headers[col_idx], points=pts)
        )
    meta["_effectiveSort"] = eff_sort
    meta["_missingCount"] = missing_count
    return headers, categories, series_list, meta


def load_points(
    path: Path, x_col: int = 0, y_col: int = 1
) -> tuple[list[str], list[CliPoint], dict[str, Any]]:
    """Backward-compatible single-series loader returning headers, points, and metadata."""
    headers, _, series_list, meta = load_multi_series(path, x_col, [y_col])
    return headers, (series_list[0].points if series_list else []), meta
