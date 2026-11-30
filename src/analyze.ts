/**
 * Pitch contour analysis over decoded audio.
 */

import { decodeAudio, decodeAudioFile } from './decode.ts';
import { detectPitchYin } from './yin.ts';
import { frequencyToNote } from './notes.ts';
import {
  DEFAULT_MAX_DURATION_SECONDS,
} from './types.ts';
import type {
  AnalyzeOptions,
  DecodedAudio,
  PitchAnalysis,
  PitchFrame,
  PitchSummary,
} from './types.ts';

/**
 * Analyze pitch from audio file bytes (MP3, WAV, M4A, or AAC).
 *
 * Monophonic, relatively dry recordings work best. This diagnoses pitch;
 * it does not correct or rewrite audio.
 */
export async function analyzePitch(
  data: Uint8Array,
  options: AnalyzeOptions = {},
): Promise<PitchAnalysis> {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  const decoded = await decodeAudio(data, {
    sampleRate: options.sampleRate,
    ffmpegPath: options.ffmpegPath,
    maxDurationSeconds: Number.isFinite(maxDurationSeconds)
      ? maxDurationSeconds
      : undefined,
  });
  return analyzeDecoded(decoded, options, maxDurationSeconds);
}

/**
 * Analyze pitch from an audio file path.
 */
export async function analyzePitchFile(
  path: string,
  options: AnalyzeOptions = {},
): Promise<PitchAnalysis> {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  const decoded = await decodeAudioFile(path, {
    sampleRate: options.sampleRate,
    ffmpegPath: options.ffmpegPath,
    maxDurationSeconds: Number.isFinite(maxDurationSeconds)
      ? maxDurationSeconds
      : undefined,
  });
  return analyzeDecoded(decoded, options, maxDurationSeconds);
}

/**
 * Analyze pitch from an already-decoded mono PCM buffer.
 *
 * No FFmpeg dependency. `sampleRate` must match the buffer.
 */
export function analyzePitchBuffer(
  samples: Float32Array,
  sampleRate: number,
  options: AnalyzeOptions = {},
): PitchAnalysis {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  return analyzeDecoded({ samples, sampleRate }, options, maxDurationSeconds);
}

function resolveMaxDuration(value: number | undefined): number {
  if (value === undefined) return DEFAULT_MAX_DURATION_SECONDS;
  if (value === Infinity) return Infinity;
  if (!(value > 0) || Number.isNaN(value)) {
    throw new RangeError(
      `maxDurationSeconds must be a positive number or Infinity, got ${value}`,
    );
  }
  return value;
}

function analyzeDecoded(
  decoded: DecodedAudio,
  options: AnalyzeOptions,
  maxDurationSeconds: number,
): PitchAnalysis {
  const { sampleRate } = decoded;
  const durationSeconds = decoded.samples.length / sampleRate;

  const maxSamples = Number.isFinite(maxDurationSeconds)
    ? Math.floor(maxDurationSeconds * sampleRate)
    : decoded.samples.length;
  const samples = decoded.samples.length > maxSamples
    ? decoded.samples.subarray(0, maxSamples)
    : decoded.samples;
  const analyzedDurationSeconds = samples.length / sampleRate;

  const frameSize = options.frameSize ?? 2048;
  const hopSize = options.hopSize ?? 512;
  if (frameSize < 4 || hopSize < 1) {
    throw new RangeError('frameSize must be >= 4 and hopSize must be >= 1');
  }

  const yinOpts = {
    threshold: options.yinThreshold ?? 0.15,
    minFrequencyHz: options.minFrequencyHz ?? 65,
    maxFrequencyHz: options.maxFrequencyHz ?? 2093,
  };

  const contour: PitchFrame[] = [];
  const noteCounts = new Map<string, number>();
  let frequencySum = 0;
  let minFrequencyHz: number | null = null;
  let maxFrequencyHz: number | null = null;
  let voicedFrameCount = 0;

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frame = samples.subarray(start, start + frameSize);
    const timeSeconds = start / sampleRate;
    const yin = detectPitchYin(frame, sampleRate, yinOpts);

    if (!yin) {
      contour.push({
        timeSeconds,
        frequencyHz: null,
        note: null,
        cents: null,
        clarity: null,
      });
      continue;
    }

    const mapping = frequencyToNote(yin.frequencyHz);
    contour.push({
      timeSeconds,
      frequencyHz: yin.frequencyHz,
      note: mapping.note,
      cents: mapping.cents,
      clarity: yin.clarity,
    });

    voicedFrameCount++;
    frequencySum += yin.frequencyHz;
    noteCounts.set(mapping.note, (noteCounts.get(mapping.note) ?? 0) + 1);
    minFrequencyHz = minFrequencyHz === null
      ? yin.frequencyHz
      : Math.min(minFrequencyHz, yin.frequencyHz);
    maxFrequencyHz = maxFrequencyHz === null
      ? yin.frequencyHz
      : Math.max(maxFrequencyHz, yin.frequencyHz);
  }

  const summary = buildSummary(
    noteCounts,
    frequencySum,
    minFrequencyHz,
    maxFrequencyHz,
    voicedFrameCount,
    contour.length,
  );

  return {
    contour,
    summary,
    sampleRate,
    durationSeconds,
    analyzedDurationSeconds,
  };
}

function buildSummary(
  noteCounts: Map<string, number>,
  frequencySum: number,
  minFrequencyHz: number | null,
  maxFrequencyHz: number | null,
  voicedFrameCount: number,
  totalFrameCount: number,
): PitchSummary {
  let mostCommonNote: string | null = null;
  let mostCommonCount = 0;
  for (const [note, count] of noteCounts) {
    if (count > mostCommonCount) {
      mostCommonNote = note;
      mostCommonCount = count;
    }
  }

  return {
    mostCommonNote,
    averageFrequencyHz: voicedFrameCount > 0
      ? frequencySum / voicedFrameCount
      : null,
    minFrequencyHz,
    maxFrequencyHz,
    uniqueNoteCount: noteCounts.size,
    voicedFrameCount,
    totalFrameCount,
  };
}
