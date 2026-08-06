/**
 * Generates a harmless test clip for exercising the preview player.
 *
 * The clip is a short synthesized chime — a few sine tones with a soft
 * envelope. It contains no music, no recording, and nothing copyrighted, so it
 * is safe to upload to Sanity during development. It is written to
 * `test-audio/`, which is git-ignored: test audio never enters the repository.
 *
 * Run with:
 *
 *   pnpm audio:test-clip
 *
 * WAV is written directly (no dependencies). If `ffmpeg` is on PATH, an MP3 is
 * produced as well — MP3 is what real previews must use, so testing with it is
 * closer to production. Without ffmpeg the WAV alone is still perfectly usable
 * for local playback testing; browsers play it fine.
 *
 * This script never uploads anything. See README "Test-audio workflow" for the
 * Studio steps and for how to remove the clip before launch.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const SAMPLE_RATE = 44_100;
const DURATION_SECONDS = 20;
const OUTPUT_DIR = path.resolve(process.cwd(), "test-audio");
const WAV_PATH = path.join(OUTPUT_DIR, "preview-test-tone.wav");
const MP3_PATH = path.join(OUTPUT_DIR, "preview-test-tone.mp3");

/** A repeating four-note figure, so it is obvious when playback is progressing. */
const NOTES = [440, 554.37, 659.25, 880];
const NOTE_SECONDS = 1.25;

function renderSamples() {
  const total = SAMPLE_RATE * DURATION_SECONDS;
  const samples = new Int16Array(total);

  for (let i = 0; i < total; i += 1) {
    const t = i / SAMPLE_RATE;
    const noteIndex = Math.floor(t / NOTE_SECONDS) % NOTES.length;
    const timeInNote = t % NOTE_SECONDS;

    // Percussive envelope with a short fade-in, so there is no click at the
    // start of each note and no long silence between them.
    const attack = Math.min(1, timeInNote / 0.01);
    const decay = Math.exp(-3 * timeInNote);
    const amplitude = 0.35 * attack * decay;

    samples[i] = Math.round(Math.sin(2 * Math.PI * NOTES[noteIndex] * timeInNote) * amplitude * 32_767);
  }

  return samples;
}

function toWav(samples) {
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < samples.length; i += 1) {
    buffer.writeInt16LE(samples[i], 44 + i * 2);
  }

  return buffer;
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(WAV_PATH, toWav(renderSamples()));
console.log(`[audio:test-clip] wrote ${WAV_PATH} (${DURATION_SECONDS}s synthesized chime)`);

const ffmpeg = spawnSync("ffmpeg", ["-y", "-i", WAV_PATH, "-codec:a", "libmp3lame", "-b:a", "192k", MP3_PATH], {
  stdio: "ignore",
});

if (ffmpeg.status === 0) {
  console.log(`[audio:test-clip] wrote ${MP3_PATH} (192 kbps MP3)`);
  console.log("[audio:test-clip] upload the .mp3 in Studio — see README \"Test-audio workflow\".");
} else {
  console.log("[audio:test-clip] ffmpeg not available — only the .wav was written.");
  console.log("[audio:test-clip] the .wav is playable in browsers and fine for local testing.");
  console.log("[audio:test-clip] to produce the MP3 that real previews must use:");
  console.log(`[audio:test-clip]   ffmpeg -i "${WAV_PATH}" -codec:a libmp3lame -b:a 192k "${MP3_PATH}"`);
}

console.log("[audio:test-clip] test-audio/ is git-ignored — do not commit generated or real audio.");
