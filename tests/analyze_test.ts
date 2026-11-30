import {
  assert,
  assertAlmostEquals,
  assertEquals,
  assertRejects,
} from '@std/assert';
import {
  analyzePitch,
  analyzePitchBuffer,
  encodeWav,
  frequencyToNote,
  UnsupportedFormatError,
} from '../mod.ts';

const FIXTURES = new URL('./fixtures/', import.meta.url);

function sine(
  frequencyHz: number,
  sampleRate: number,
  seconds: number,
  amplitude = 0.4,
): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
  }
  return samples;
}

Deno.test('analyzePitchBuffer detects A4 contour and summary', () => {
  const sampleRate = 44100;
  const samples = sine(440, sampleRate, 0.5);
  const result = analyzePitchBuffer(samples, sampleRate, {
    maxDurationSeconds: Infinity,
  });

  assert(result.summary.voicedFrameCount > 10);
  assertEquals(result.summary.mostCommonNote, 'A4');
  assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 3);
  assertEquals(result.summary.uniqueNoteCount, 1);
  assert(result.summary.minFrequencyHz! > 430);
  assert(result.summary.maxFrequencyHz! < 450);

  const voiced = result.contour.filter((f) => f.frequencyHz !== null);
  assert(voiced.length > 0);
  for (const frame of voiced) {
    assertEquals(frame.note, 'A4');
    assert(Math.abs(frame.cents!) < 20);
  }
});

Deno.test('analyzePitch reads PCM WAV bytes without FFmpeg', async () => {
  const sampleRate = 44100;
  const wav = encodeWav(sine(440, sampleRate, 0.4), sampleRate);
  const result = await analyzePitch(wav, { maxDurationSeconds: Infinity });
  assertEquals(result.summary.mostCommonNote, 'A4');
  assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 3);
});

Deno.test('analyzePitch honors maxDurationSeconds window', async () => {
  const sampleRate = 44100;
  // 1 s of A4 then 1 s of C5 — with a 0.4 s cap only A4 should dominate
  const a4 = sine(440, sampleRate, 1);
  const c5 = sine(523.2511306011972, sampleRate, 1);
  const combined = new Float32Array(a4.length + c5.length);
  combined.set(a4, 0);
  combined.set(c5, a4.length);

  const wav = encodeWav(combined, sampleRate);
  const capped = await analyzePitch(wav, { maxDurationSeconds: 0.4 });
  assertEquals(capped.summary.mostCommonNote, 'A4');
  assert(capped.analyzedDurationSeconds <= 0.41);

  const full = await analyzePitch(wav, { maxDurationSeconds: Infinity });
  assert(full.analyzedDurationSeconds > 1.5);
  assert(full.summary.uniqueNoteCount >= 2);
});

Deno.test('analyzePitchBuffer reports cents on detuned pitch', () => {
  const sampleRate = 44100;
  const detuned = 440 * 2 ** (15 / 1200); // +15 cents
  const result = analyzePitchBuffer(sine(detuned, sampleRate, 0.4), sampleRate, {
    maxDurationSeconds: Infinity,
  });
  assertEquals(result.summary.mostCommonNote, 'A4');
  const voiced = result.contour.filter((f) => f.cents !== null);
  assert(voiced.length > 0);
  const avgCents =
    voiced.reduce((sum, f) => sum + f.cents!, 0) / voiced.length;
  assertAlmostEquals(avgCents, 15, 5);
});

Deno.test('fixture WAV files analyze correctly', async () => {
  const a4Path = new URL('a4-440.wav', FIXTURES);
  const c4Path = new URL('c4-261.wav', FIXTURES);
  const a4Bytes = await Deno.readFile(a4Path);
  const c4Bytes = await Deno.readFile(c4Path);

  const a4 = await analyzePitch(a4Bytes, { maxDurationSeconds: Infinity });
  assertEquals(a4.summary.mostCommonNote, 'A4');

  const c4 = await analyzePitch(c4Bytes, { maxDurationSeconds: Infinity });
  assertEquals(c4.summary.mostCommonNote, 'C4');
});

Deno.test('analyzePitch rejects empty buffers', async () => {
  await assertRejects(
    () => analyzePitch(new Uint8Array()),
    UnsupportedFormatError,
  );
});

Deno.test('frequencyToNote used by contour matches MIDI A4', () => {
  const mapping = frequencyToNote(440);
  assertEquals(mapping.note, 'A4');
});

Deno.test('compressed fixtures (MP3/M4A/AAC) analyze via FFmpeg', async () => {
  for (const name of ['a4-440.mp3', 'a4-440.m4a', 'a4-440.aac']) {
    const path = new URL(name, FIXTURES);
    try {
      await Deno.stat(path);
    } catch {
      continue;
    }
    const bytes = await Deno.readFile(path);
    const result = await analyzePitch(bytes, { maxDurationSeconds: Infinity });
    assertEquals(result.summary.mostCommonNote, 'A4', name);
    assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 10);
  }
});
