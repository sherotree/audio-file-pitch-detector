# audio-file-pitch-detector

[Audio File Pitch Detector](https://www.uwarp.design/audio-file-pitch-detector) — free browser tool for detecting pitch, notes, and Hz from uploaded audio (the reference UI for this library).

Portable TypeScript library for monophonic pitch detection from audio files. Accepts MP3, WAV, M4A, and AAC; estimates fundamental frequency over time with the YIN algorithm; reports 12-tone equal temperament note names (A4 = 440 Hz), exact Hz, and cents deviation; and returns a pitch contour plus summary stats. All analysis is local — no microphone, no network, no UI.

Package: **`@sherotree/audio-file-pitch-detector`** on [JSR](https://jsr.io/@sherotree/audio-file-pitch-detector) (`0.1.0`).

> **Best results:** Use monophonic, relatively dry recordings (one voice or one instrument). This library **diagnoses** pitch — it does not correct, retune, or rewrite audio.

## Install

```bash
deno add jsr:@sherotree/audio-file-pitch-detector
# or
npx jsr add @sherotree/audio-file-pitch-detector
```

## Quick start

```ts
import { analyzePitch } from '@sherotree/audio-file-pitch-detector';

const bytes = await Deno.readFile('take.wav');
const result = await analyzePitch(bytes);

console.log(result.summary.mostCommonNote);
console.log(result.summary.averageFrequencyHz);
console.log(result.summary.minFrequencyHz, result.summary.maxFrequencyHz);
console.log(result.summary.uniqueNoteCount);

for (const frame of result.contour) {
  if (frame.frequencyHz == null) continue;
  console.log(
    frame.timeSeconds.toFixed(3),
    frame.note,
    frame.frequencyHz.toFixed(2),
    frame.cents?.toFixed(1),
  );
}
```

## System dependencies

| Input | Dependency | Notes |
| --- | --- | --- |
| Uncompressed PCM WAV | None | Pure TypeScript decode |
| MP3 / M4A / AAC / non-PCM WAV | **FFmpeg** (`ffmpeg` on PATH) | Documented runtime dependency |

```bash
# macOS
brew install ffmpeg

# Ubuntu / Debian
apt-get install ffmpeg
```

Pass `ffmpegPath` in options if the binary is not named `ffmpeg`.

There is **no hard file-size limit** in this library (unlike some browser upload UIs). Very long files default to analyzing the **first two minutes**; override with `maxDurationSeconds`.

## API

| Export | Role |
| --- | --- |
| `analyzePitch(bytes, options?)` | Decode file bytes and return pitch contour + summary |
| `analyzePitchFile(path, options?)` | Same, reading from a filesystem path |
| `analyzePitchBuffer(samples, sampleRate, options?)` | Analyze already-decoded mono PCM (no FFmpeg) |
| `detectPitchYin(frame, sampleRate, options?)` | Single-frame YIN estimate |
| `frequencyToNote(hz)` | Map Hz → note name, cents, MIDI (A4 = 440) |
| `decodeAudio(bytes, options?)` | Decode to mono PCM |
| `encodeWav(samples, sampleRate)` | Encode mono float PCM as 16-bit WAV |
| `MissingDependencyError` | Thrown when FFmpeg is required but missing |
| `UnsupportedFormatError` | Thrown when audio cannot be decoded |

### Options

```ts
interface AnalyzeOptions {
  /** Max seconds to analyze from the start. Default: 120. Use Infinity for full file. */
  maxDurationSeconds?: number;
  /** Analysis window size in samples. Default: 2048. */
  frameSize?: number;
  /** Hop between frames in samples. Default: 512. */
  hopSize?: number;
  /** Target sample rate when decoding via FFmpeg. Default: 44100. */
  sampleRate?: number;
  /** YIN threshold (lower = stricter). Default: 0.15. */
  yinThreshold?: number;
  /** Minimum frequency (Hz). Default: 65. */
  minFrequencyHz?: number;
  /** Maximum frequency (Hz). Default: 2093. */
  maxFrequencyHz?: number;
  /** FFmpeg binary path. Default: "ffmpeg". */
  ffmpegPath?: string;
}
```

### Result shape

```ts
interface PitchFrame {
  timeSeconds: number;
  frequencyHz: number | null; // null = unvoiced
  note: string | null;        // e.g. "A4", "C#3"
  cents: number | null;       // deviation from nearest 12-TET note
  clarity: number | null;     // YIN periodicity in [0, 1]
}

interface PitchSummary {
  mostCommonNote: string | null;
  averageFrequencyHz: number | null;
  minFrequencyHz: number | null;
  maxFrequencyHz: number | null;
  uniqueNoteCount: number;
  voicedFrameCount: number;
  totalFrameCount: number;
}

interface PitchAnalysis {
  contour: PitchFrame[];
  summary: PitchSummary;
  sampleRate: number;
  durationSeconds: number;
  analyzedDurationSeconds: number;
}
```

## Examples

### Analyze a buffer without decoding

```ts
import { analyzePitchBuffer } from '@sherotree/audio-file-pitch-detector';

const result = analyzePitchBuffer(monoSamples, 44100, {
  maxDurationSeconds: Infinity,
});
console.log(result.summary);
```

### Override the default two-minute window

```ts
import { analyzePitch } from '@sherotree/audio-file-pitch-detector';

const bytes = await Deno.readFile('long-take.mp3');

// Analyze only the first 30 seconds
await analyzePitch(bytes, { maxDurationSeconds: 30 });

// Analyze the entire file
await analyzePitch(bytes, { maxDurationSeconds: Infinity });
```

### Map a frequency to a note

```ts
import { frequencyToNote } from '@sherotree/audio-file-pitch-detector';

const { note, cents, exactFrequencyHz } = frequencyToNote(442);
console.log(note, cents, exactFrequencyHz);
```

## Tips

- Prefer a single voice or solo instrument; dense mixes confuse YIN.
- Uncompressed WAV often yields cleaner contours than low-bitrate MP3.
- Reduce background noise and reverb when possible.
- Empty / unvoiced frames on the contour are normal for silence and noisy segments.

## Checks

```bash
deno task check
deno task test
deno task publish:dry-run
```

## License

MIT. See [LICENSE](./LICENSE).

## Author

[Sherotree](https://github.com/sherotree)
