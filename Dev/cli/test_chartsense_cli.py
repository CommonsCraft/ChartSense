#!/usr/bin/env python3
# @module: chartsense.cli.test_chartsense_cli
# @purpose: Stdlib unittest suite for the cross-platform ChartSense v1.0.0 Python CLI.
# @depends-on: unittest, json, struct, tempfile, wave, pathlib, chartsense_cli
# @exports: none

from __future__ import annotations

import json
import struct
import sys
import tempfile
import unittest
import wave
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

    def test_multi_series_grouped_bar_dark_theme_and_sort(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            csv_path = tmp / "formats.csv"
            html_path = tmp / "formats.html"
            csv_path.write_text(
                "Month,Print,Audio,Kits\nJan,100,40,20\nFeb,300,80,50\nMar,200,60,30\n",
                encoding="utf-8",
            )
            code = main(
                [
                    str(csv_path),
                    "--type",
                    "bar",
                    "--y-cols",
                    "1,2,3",
                    "--theme",
                    "dark-hc",
                    "--sort",
                    "value-desc",
                    "--title",
                    "Format Comparison",
                    "--alt",
                    "Three series grouped bars comparing print, audio, and lending kits.",
                    "--x-unit",
                    "Month",
                    "--y-unit",
                    "Items",
                    "--out-html",
                    str(html_path),
                    "--strict",
                ]
            )
            self.assertEqual(code, 0)
            html_out = html_path.read_text(encoding="utf-8")
            self.assertIn('id="pat-s0"', html_out)
            self.assertIn('id="pat-s1"', html_out)
            self.assertIn('id="pat-s2"', html_out)
            self.assertIn("#0b1020", html_out)
            self.assertIn('<th scope="col">Audio</th>', html_out)
            self.assertLess(html_out.index(">Feb</th>"), html_out.index(">Mar</th>"))

    def test_multiline_json_print_mono_extra_cols(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            proj = tmp / "solar.chartsense.json"
            html_path = tmp / "solar_mono.html"
            payload = {
                "rawCsv": "Month,Generated,Target\nJan,1850,1800\nFeb,2410,2200\nMar,3390,3100\n",
                "config": {
                    "chartType": "line",
                    "xCol": 0,
                    "yCol": 1,
                    "extraYCols": [2],
                    "theme": "print-mono",
                    "title": "Solar vs Target",
                    "altSummary": "Monochrome multi-line solar generation compared against monthly target.",
                    "xUnit": "Month",
                    "yUnit": "kWh",
                },
            }
            proj.write_text(json.dumps(payload), encoding="utf-8")
            code = main([str(proj), "--out-html", str(html_path), "--strict"])
            self.assertEqual(code, 0)
            html_out = html_path.read_text(encoding="utf-8")
            self.assertIn("stroke-dasharray", html_out)
            self.assertIn("Print Monochrome", html_out)
            self.assertIn('<th scope="col">Target</th>', html_out)

    def test_sort_invariant_summary_threshold_nice_ticks_and_wav_export(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            csv_path = tmp / "branch.csv"
            html_path = tmp / "branch.html"
            wav_path = tmp / "branch.wav"
            csv_path.write_text(
                "Month,Print,Audio\nJan,980,410\nFeb,1040,460\nMar,1190,520\nApr,1280,585\nMay,1395,640\nJun,1580,730\n",
                encoding="utf-8",
            )
            code = main(
                [
                    str(csv_path),
                    "--type",
                    "bar",
                    "--y-cols",
                    "1,2",
                    "--sort",
                    "value-desc",
                    "--threshold",
                    "1200",
                    "--threshold-label",
                    "Branch Goal",
                    "--title",
                    "Branch Circulation",
                    "--alt",
                    "Grouped circulation rising from January through June.",
                    "--x-unit",
                    "Month",
                    "--y-unit",
                    "Items",
                    "--out-html",
                    str(html_path),
                    "--out-wav",
                    str(wav_path),
                    "--strict",
                ]
            )
            self.assertEqual(code, 0)
            html_out = html_path.read_text(encoding="utf-8")
            self.assertIn("rising overall in source order", html_out)
            self.assertIn("3 of 6 meet or exceed Branch Goal (1200 Items).", html_out)
            self.assertIn('class="cs-threshold"', html_out)
            self.assertIn(">2,000</text>", html_out)
            self.assertNotIn(">1,580</text>", html_out)
            self.assertIn("@page{margin:1in}", html_out)
            self.assertIn("Atkinson Hyperlegible", html_out)
            self.assertIn('class="cs-skip" href="#data-table"', html_out)
            self.assertIn("forced-colors: active", html_out)

            self.assertTrue(wav_path.is_file())
            with wave.open(str(wav_path), "rb") as wf:
                self.assertEqual(wf.getnchannels(), 1)
                self.assertEqual(wf.getsampwidth(), 2)
                self.assertEqual(wf.getframerate(), 22050)
                frames = wf.readframes(wf.getnframes())
                samples = struct.unpack(f"<{len(frames) // 2}h", frames)
                self.assertGreater(max(abs(s) for s in samples), 1000)

    def test_batch_dir_exports_html_svg_wav_and_manifest(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            in_dir = tmp / "in"
            out_dir = tmp / "out"
            in_dir.mkdir()
            (in_dir / "water.csv").write_text(
                "District,Lead ppb\nNorth,2.1\nSouth,4.4\nEast,3.2\n", encoding="utf-8"
            )
            proj = {
                "rawCsv": "Quarter,R12,R24\n2025 Q1,82,78\n2025 Q2,86,81\n",
                "config": {
                    "chartType": "line",
                    "xCol": 0,
                    "yCol": 1,
                    "extraYCols": [2],
                    "theme": "dark-hc",
                    "title": "Bus On-Time",
                    "altSummary": "Quarterly bus on-time performance rising across both routes.",
                    "xUnit": "Quarter",
                    "yUnit": "Percent",
                    "thresholdValue": 90,
                    "thresholdLabel": "Target",
                },
            }
            (in_dir / "transit.chartsense.json").write_text(
                json.dumps(proj), encoding="utf-8"
            )
            code = main(
                [
                    "--batch-dir",
                    str(in_dir),
                    "--out-dir",
                    str(out_dir),
                    "--with-wav",
                    "--auto-alt",
                    "--strict",
                ]
            )
            self.assertEqual(code, 0)
            self.assertTrue((out_dir / "water.html").is_file())
            self.assertTrue((out_dir / "water.svg").is_file())
            self.assertTrue((out_dir / "water.wav").is_file())
            self.assertTrue((out_dir / "transit.html").is_file())
            self.assertTrue((out_dir / "transit.wav").is_file())
            report = json.loads((out_dir / "batch_report.json").read_text("utf-8"))
            self.assertEqual(report["fileCount"], 2)
            self.assertEqual(report["passedFiles"], 2)
            self.assertEqual(report["failedFiles"], 0)
            idx_html = (out_dir / "index.html").read_text(encoding="utf-8")
            self.assertIn("ChartSense Batch Accessibility Report", idx_html)
            self.assertIn('id="batch-table"', idx_html)
            self.assertIn("autonomously operated by Miles", idx_html)

    def test_batch_strict_flags_short_alt_and_duplicate_labels(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            in_dir = tmp / "bad_in"
            out_dir = tmp / "bad_out"
            in_dir.mkdir()
            (in_dir / "dup.csv").write_text(
                "Label,Value\nNorth,10\nnorth,20\n", encoding="utf-8"
            )
            code = main(
                [
                    "--batch-dir",
                    str(in_dir),
                    "--out-dir",
                    str(out_dir),
                    "--alt",
                    "Too short",
                    "--strict",
                ]
            )
            self.assertEqual(code, 1)
            report = json.loads((out_dir / "batch_report.json").read_text("utf-8"))
            self.assertEqual(report["failedFiles"], 1)
            self.assertFalse(report["entries"][0]["ready"])


if __name__ == "__main__":
    unittest.main()
