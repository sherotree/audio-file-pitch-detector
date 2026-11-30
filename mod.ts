/**
 * Portable TypeScript library for detecting monophonic pitch from audio files.
 *
 * Accepts MP3, WAV, M4A, and AAC; estimates fundamental frequency over time
 * with the YIN algorithm; reports note names (12-TET, A4 = 440 Hz), Hz, and
 * cents deviation; and returns a pitch contour plus summary stats.
 *
 * Monophonic, relatively dry recordings work best. This library diagnoses
 * pitch — it does not correct or rewrite audio.
 *
 * Web tool: https://www.uwarp.design/audio-file-pitch-detector
 *
 * **Decoding:** Uncompressed PCM WAV is decoded in pure TypeScript. MP3, M4A,
 * AAC, and non-PCM WAV require FFmpeg on PATH (or a custom `ffmpegPath`).
 *
 * @example
 * ```ts
 * import { analyzePitch } from '@sherotree/audio-file-pitch-detector';
 *
 * const bytes = await Deno.readFile('take.wav');
 * const result = await analyzePitch(bytes);
 * console.log(result.summary.mostCommonNote, result.summary.averageFrequencyHz);
 * ```
 *
 * @module
 */

export {
  analyzePitch,
  analyzePitchFile,
  analyzePitchBuffer,
} from './src/analyze.ts';

export { decodeAudio, decodeAudioFile } from './src/decode.ts';
export { decodeWav, encodeWav, isWav } from './src/wav.ts';
export { detectPitchYin } from './src/yin.ts';
export {
  frequencyToNote,
  midiToFrequency,
  noteNameToFrequency,
} from './src/notes.ts';

export type {
  AnalyzeOptions,
  DecodedAudio,
  NoteMapping,
  PitchAnalysis,
  PitchFrame,
  PitchSummary,
} from './src/types.ts';

export {
  A4_FREQUENCY_HZ,
  DEFAULT_MAX_DURATION_SECONDS,
  MissingDependencyError,
  UnsupportedFormatError,
} from './src/types.ts';

export type { YinOptions, YinResult } from './src/yin.ts';
export type { DecodeOptions } from './src/decode.ts';
