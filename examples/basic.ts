/**
 * Minimal example: synthesize an A4 tone, analyze pitch, print summary.
 *
 * Run: deno task example
 */

import {
  analyzePitchBuffer,
  encodeWav,
  frequencyToNote,
} from '../mod.ts';

const sampleRate = 44100;
const durationSeconds = 1;
const frequencyHz = 440;
const samples = new Float32Array(Math.floor(sampleRate * durationSeconds));

for (let i = 0; i < samples.length; i++) {
  samples[i] = 0.4 * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
}

const analysis = analyzePitchBuffer(samples, sampleRate, {
  maxDurationSeconds: Infinity,
});

console.log('Most common note:', analysis.summary.mostCommonNote);
console.log('Average Hz:', analysis.summary.averageFrequencyHz?.toFixed(2));
console.log('Range:', analysis.summary.minFrequencyHz?.toFixed(2), '-', analysis.summary.maxFrequencyHz?.toFixed(2));
console.log('Unique notes:', analysis.summary.uniqueNoteCount);
console.log('Voiced frames:', analysis.summary.voicedFrameCount, '/', analysis.summary.totalFrameCount);

const mapping = frequencyToNote(440);
console.log('440 Hz maps to', mapping.note, `(${mapping.cents.toFixed(1)} cents)`);

// Optional: write a WAV fixture for manual inspection
const outPath = new URL('../tests/fixtures/a4-440.wav', import.meta.url);
await Deno.mkdir(new URL('.', outPath), { recursive: true });
await Deno.writeFile(outPath, encodeWav(samples, sampleRate));
console.log('Wrote', outPath.pathname);
