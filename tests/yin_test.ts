import { assert, assertAlmostEquals, assertEquals } from '@std/assert';
import { detectPitchYin } from '../mod.ts';

function sine(frequencyHz: number, sampleRate: number, seconds: number): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = 0.5 * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
  }
  return samples;
}

Deno.test('detectPitchYin finds A4 (440 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(440, sampleRate, 0.1);
  const result = detectPitchYin(samples, sampleRate);
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 440, 2);
  assert(result!.clarity > 0.8);
});

Deno.test('detectPitchYin finds C4 (~261.63 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(261.6255653005986, sampleRate, 0.12);
  const result = detectPitchYin(samples, sampleRate, {
    minFrequencyHz: 80,
    maxFrequencyHz: 1000,
  });
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 261.63, 2);
});

Deno.test('detectPitchYin returns null for silence', () => {
  const samples = new Float32Array(2048);
  const result = detectPitchYin(samples, 44100);
  assertEquals(result, null);
});
