// @module: chartsense.features.sonify.wavExport
// @purpose: Pure offline PCM 16-bit mono WAV synthesizer for ChartSense audio sonification stems.
// @depends-on: chartsense.core.types, chartsense.features.sonify.pitchMap
// @exports: WAV_SAMPLE_RATE, buildSonificationWav

import type { DataPoint, SonifyConfig } from "../../core/types";
import { mapValueToHz } from "./pitchMap";

export const WAV_SAMPLE_RATE = 22050;
const MAX_WAV_POINTS = 5000;
const SILENT_FALLBACK_SECONDS = 0.25;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function encodeMonoPcmWav(sampleCount: number): { bytes: Uint8Array; view: DataView } {
  const dataByteLen = sampleCount * 2;
  const buffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLen, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, WAV_SAMPLE_RATE, true);
  view.setUint32(28, WAV_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLen, true);

  return { bytes: new Uint8Array(buffer), view };
}

export function buildSonificationWav(
  points: readonly DataPoint[],
  sonify: SonifyConfig
): Uint8Array {
  const capped = points.slice(0, MAX_WAV_POINTS);
  if (capped.length === 0) {
    const silentSamples = Math.round(WAV_SAMPLE_RATE * SILENT_FALLBACK_SECONDS);
    return encodeMonoPcmWav(silentSamples).bytes;
  }

  const values = capped.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const stepMs = Math.max(110, Math.min(1200, Math.round(sonify.stepMs)));
  const toneMs = Math.min(260, Math.round(stepMs * 0.78));
  const stepSamples = Math.max(1, Math.round((WAV_SAMPLE_RATE * stepMs) / 1000));
  const toneSamples = Math.min(
    stepSamples,
    Math.max(1, Math.round((WAV_SAMPLE_RATE * toneMs) / 1000))
  );
  const envSamples = Math.max(
    1,
    Math.min(Math.floor(toneSamples / 2), Math.round(WAV_SAMPLE_RATE * 0.015))
  );
  const peakAmp = 0.28 * 32767;

  const totalSamples = capped.length * stepSamples;
  const { bytes, view } = encodeMonoPcmWav(totalSamples);

  for (let pIdx = 0; pIdx < capped.length; pIdx += 1) {
    const pt = capped[pIdx]!;
    const { hz } = mapValueToHz(
      pt.value,
      minVal,
      maxVal,
      sonify.minHz,
      sonify.maxHz,
      sonify.scaleMode
    );
    const baseSample = pIdx * stepSamples;

    for (let i = 0; i < toneSamples; i += 1) {
      const t = i / WAV_SAMPLE_RATE;
      const tri = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * hz * t));
      let env = 1;
      if (i < envSamples) {
        env = i / envSamples;
      } else if (i > toneSamples - envSamples) {
        env = (toneSamples - i) / envSamples;
      }
      const sample = Math.max(-32767, Math.min(32767, Math.round(tri * env * peakAmp)));
      view.setInt16(44 + (baseSample + i) * 2, sample, true);
    }
  }

  return bytes;
}
