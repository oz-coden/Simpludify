import { assetInteger, invalidAsset } from "./asset-policy";

export interface WaveformOptions {
  /** Start in buffer seconds. Defaults to zero. */
  readonly offset?: number;
  /** Positive length in buffer seconds. Defaults to the remaining buffer. */
  readonly duration?: number;
  /** Zero-based channel. Omit to take the largest peak across all channels. */
  readonly channel?: number;
}

/**
 * Absolute peaks in up to `bins` adjacent buckets of decoded audio.
 * Analyze every sample once, without mixing, normalizing or allocating a copy of the track.
 */
export function waveformPeaks(
  buffer: AudioBuffer,
  bins: number,
  { offset = 0, duration, channel }: WaveformOptions = {},
): Float32Array {
  assetInteger(bins, 1, Number.MAX_SAFE_INTEGER, "waveform bin count");
  if (!Number.isFinite(offset) || offset < 0)
    throw invalidAsset("waveform offset");
  if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0))
    throw invalidAsset("waveform duration");
  if (channel !== undefined)
    assetInteger(channel, 0, buffer.numberOfChannels - 1, "waveform channel");

  // Include frames whose start times fall in the half-open selection.
  const frameAt = (seconds: number) => {
    const frame = Math.min(buffer.length, seconds * buffer.sampleRate);
    // A decimal offset plus duration can land just above an integer frame.
    return Math.ceil(frame - Number.EPSILON * frame);
  };
  const start = frameAt(offset);
  const end =
    duration === undefined ? buffer.length : frameAt(offset + duration);
  if (start >= end) return new Float32Array(0);
  const frames = end - start;
  const count = Math.min(bins, frames);
  const peaks = new Float32Array(count);
  const last = channel ?? buffer.numberOfChannels - 1;
  for (let c = channel ?? 0; c <= last; c++) {
    const samples = buffer.getChannelData(c);
    let index = start;
    for (let i = 0; i < count; i++) {
      const until = start + Math.floor(((i + 1) * frames) / count);
      let peak = peaks[i] ?? 0;
      while (index < until) {
        const sample = samples[index++] ?? 0;
        if (!Number.isFinite(sample)) throw invalidAsset("waveform sample");
        peak = Math.max(peak, Math.abs(sample));
      }
      peaks[i] = peak;
    }
  }
  return peaks;
}
