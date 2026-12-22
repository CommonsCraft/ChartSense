#!/usr/bin/env python3
# @module: chartsense.cli.chartsense_audio
# @purpose: Zero-dependency offline PCM 16-bit mono WAV sonification stem exporter for ChartSense CLI.
# @depends-on: math, pathlib, struct, wave, chartsense_render
# @exports: WAV_SAMPLE_RATE, map_value_to_hz, write_sonification_wav
"""Offline 16-bit mono PCM WAV sonification synthesizer (stdlib only)."""

from __future__ import annotations

import math
import struct
import wave
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from chartsense_render import CliPoint

WAV_SAMPLE_RATE = 22050
MIN_SAFE_HZ = 110.0
MAX_SAFE_HZ = 1760.0
MAX_WAV_POINTS = 5000


def map_value_to_hz(
    value: float,
    min_val: float,
    max_val: float,
    min_hz: float = 220.0,
    max_hz: float = 880.0,
    scale_mode: str = "linear",
) -> float:
    """Map a numeric data point linearly or logarithmically into a safe Hz range."""
    low_hz = max(MIN_SAFE_HZ, min(MAX_SAFE_HZ, min(min_hz, max_hz)))
    high_hz = max(MIN_SAFE_HZ, min(MAX_SAFE_HZ, max(min_hz, max_hz)))
    if abs(max_val - min_val) < 1e-12:
        return (low_hz + high_hz) / 2.0
    if scale_mode == "log" and min_val > 0 and value > 0 and max_val > 0:
        ratio = (math.log10(value) - math.log10(min_val)) / (
            math.log10(max_val) - math.log10(min_val)
        )
    else:
        ratio = (value - min_val) / (max_val - min_val)
    clamped = max(0.0, min(1.0, ratio))
    return low_hz + clamped * (high_hz - low_hz)


def write_sonification_wav(
    output_path: Path,
    points: list[CliPoint],
    scale_mode: str = "linear",
    min_hz: float = 220.0,
    max_hz: float = 880.0,
    step_ms: int = 260,
) -> int:
    """Synthesize and write a 16-bit mono PCM WAV stem, returning sample count."""
    capped = points[:MAX_WAV_POINTS]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if not capped:
        silent_count = round(WAV_SAMPLE_RATE * 0.25)
        with wave.open(str(output_path), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(WAV_SAMPLE_RATE)
            wf.writeframes(b"\x00\x00" * silent_count)
        return silent_count

    vals = [p.value for p in capped]
    min_val, max_val = min(vals), max(vals)
    clamped_step_ms = max(110, min(1200, int(step_ms)))
    tone_ms = min(260, round(clamped_step_ms * 0.78))
    step_samples = max(1, round(WAV_SAMPLE_RATE * clamped_step_ms / 1000.0))
    tone_samples = min(step_samples, max(1, round(WAV_SAMPLE_RATE * tone_ms / 1000.0)))
    env_samples = max(1, min(tone_samples // 2, round(WAV_SAMPLE_RATE * 0.015)))
    peak_amp = 0.28 * 32767.0
    silence_pad = b"\x00\x00" * (step_samples - tone_samples)

    chunks: list[bytes] = []
    for pt in capped:
        hz = map_value_to_hz(pt.value, min_val, max_val, min_hz, max_hz, scale_mode)
        samples: list[int] = []
        for i in range(tone_samples):
            t = i / WAV_SAMPLE_RATE
            tri = (2.0 / math.pi) * math.asin(math.sin(2.0 * math.pi * hz * t))
            if i < env_samples:
                env = i / env_samples
            elif i > tone_samples - env_samples:
                env = (tone_samples - i) / env_samples
            else:
                env = 1.0
            s = round(tri * env * peak_amp)
            samples.append(max(-32767, min(32767, s)))
        chunks.append(struct.pack(f"<{len(samples)}h", *samples))
        if silence_pad:
            chunks.append(silence_pad)

    with wave.open(str(output_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(WAV_SAMPLE_RATE)
        wf.writeframes(b"".join(chunks))
    return len(capped) * step_samples
