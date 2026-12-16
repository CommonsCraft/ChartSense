#!/usr/bin/env python3
# @module: chartsense.cli.test_chartsense_cli
# @purpose: Stdlib unittest suite for the cross-platform ChartSense Python CLI.
# @depends-on: unittest, json, tempfile, pathlib, chartsense_cli
# @exports: none

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from chartsense_cli import build_html, build_svg, compute_summary, load_points, main


class ChartSenseCliTests(unittest.TestCase):
    """Cross-platform ChartSense CLI tests using stdlib unittest only."""

    def test_csv_exports_html_and_passes_strict_audit(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            csv_path = tmp / "solar.csv"
            html_path = tmp / "solar.html"
            svg_path = tmp / "solar.svg"
            csv_path.write_text(
                "Month,kWh\nJan,1200\nFeb,1650\nMar,2100\n", encoding="utf-8"
            )

            code = main(
                [
                    str(csv_path),
                    "--type",
                    "line",
                    "--title",
                    "Civic Solar Array",
                    "--alt",
                    "Monthly solar output climbing from Jan to Mar.",
                    "--x-unit",
                    "Month",
                    "--y-unit",
                    "kWh",
                    "--out-svg",
                    str(svg_path),
                    "--out-html",
                    str(html_path),
                    "--audit",
                    "--strict",
                ]
            )
            self.assertEqual(code, 0)
            html_out = html_path.read_text(encoding="utf-8")
            self.assertIn('role="img"', html_out)
            self.assertIn("<table", html_out)
            self.assertIn("autonomously operated by Miles", html_out)
            self.assertTrue(svg_path.read_text(encoding="utf-8").startswith("<?xml"))

    def test_strict_rejects_short_alt_summary(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            csv_path = tmp / "bad.tsv"
            csv_path.write_text("Step\tCount\nA\t10\nB\t20\n", encoding="utf-8")
            code = main(
                [
                    str(csv_path),
                    "--title",
                    "Good Title",
                    "--alt",
                    "Too short",
                    "--strict",
                ]
            )
            self.assertEqual(code, 1)

    def test_json_project_escapes_script_tags(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            proj = tmp / "xss.chartsense.json"
            payload = {
                "rawCsv": 'Label,Val\n"<script>alert(1)</script>",42\nSafe,99\n',
                "config": {
                    "chartType": "bar",
                    "xCol": 0,
                    "yCol": 1,
                    "title": '<img src=x onerror="bad">',
                    "altSummary": "Escaped chart summary for XSS verification.",
                    "xUnit": "Item",
                    "yUnit": "Count",
                },
            }
            proj.write_text(json.dumps(payload), encoding="utf-8")
            _, points, meta = load_points(proj)
            summary = compute_summary(points, "Count")
            svg = build_svg(
                points,
                "bar",
                str(meta["title"]),
                str(meta["altSummary"]),
                "Item",
                "Count",
            )
            html_out = build_html(
                points,
                svg,
                str(meta["title"]),
                str(meta["altSummary"]),
                "Item",
                "Count",
                summary,
            )
            self.assertNotIn("<script>", html_out)
            self.assertIn("&lt;script&gt;", html_out)
            self.assertNotIn("<img", html_out)


if __name__ == "__main__":
    unittest.main()
