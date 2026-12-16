// @module: chartsense.features.sonify.audioEngine
// @purpose: User-gesture-gated Web Audio synthesizer for single-point chimes and timed series sweeps.
// @depends-on: chartsense.core.types, chartsense.features.sonify.pitchMap
// @exports: AudioSonifier, createAudioSonifier

import type { DataPoint, SonifyConfig } from "../../core/types";
import { mapValueToHz } from "./pitchMap";

export interface AudioSonifier {
  isPlaying: () => boolean;
  playTone: (hz: number, durationMs?: number) => void;
  startSweep: (
    points: readonly DataPoint[],
    sonify: SonifyConfig,
    onStep: (index: number, hz: number) => void,
    onFinish: () => void
  ) => void;
  stop: () => void;
}

export function createAudioSonifier(): AudioSonifier {
  let ctx: AudioContext | null = null;
  let sweepTimer: ReturnType<typeof setInterval> | null = null;
  let playing = false;

  function ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      ctx = new AudioCtor();
    }
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  }

  function playTone(hz: number, durationMs = 170): void {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const dur = Math.max(0.06, Math.min(1.5, durationMs / 1000));
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (err) {
      void err;
    }
  }

  function stop(): void {
    if (sweepTimer !== null) {
      clearInterval(sweepTimer);
      sweepTimer = null;
    }
    playing = false;
  }

  function startSweep(
    points: readonly DataPoint[],
    sonify: SonifyConfig,
    onStep: (index: number, hz: number) => void,
    onFinish: () => void
  ): void {
    stop();
    if (points.length === 0) {
      onFinish();
      return;
    }
    const vals = points.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const stepMs = Math.max(110, Math.min(1200, Math.round(sonify.stepMs)));

    playing = true;
    let idx = 0;

    const triggerStep = (): void => {
      if (!playing || idx >= points.length) {
        stop();
        onFinish();
        return;
      }
      const pt = points[idx]!;
      const { hz } = mapValueToHz(
        pt.value,
        minVal,
        maxVal,
        sonify.minHz,
        sonify.maxHz,
        sonify.scaleMode
      );
      playTone(hz, Math.min(260, Math.round(stepMs * 0.78)));
      onStep(idx, hz);
      idx += 1;
      if (idx >= points.length) {
        setTimeout(() => {
          if (playing) {
            stop();
            onFinish();
          }
        }, stepMs);
      }
    };

    triggerStep();
    if (points.length > 1) {
      sweepTimer = setInterval(triggerStep, stepMs);
    }
  }

  return {
    isPlaying: () => playing,
    playTone,
    startSweep,
    stop
  };
}
