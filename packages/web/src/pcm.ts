import { assetInteger, invalidAsset } from "./asset-policy";

/** Planar, normalized PCM. The arrays are copied, and remain caller-owned. */
export interface PcmSource {
  /** Frames per second, 8000–96000 Hz. */
  readonly sampleRate: number;
  /** One nonempty, equal-length array per channel, in playback order. */
  readonly channels: readonly Float32Array[];
}

/** Construct a buffer without unlocking or even creating a playback device. */
export function pcmBuffer(source: PcmSource): AudioBuffer {
  const sampleRate = assetInteger(
    source?.sampleRate,
    8000,
    96000,
    "PCM sample rate",
  );
  const { channels } = source;
  if (!Array.isArray(channels)) throw invalidAsset("PCM channels");
  const numberOfChannels = assetInteger(
    channels.length,
    1,
    32,
    "PCM channel count",
  );
  const input: readonly Float32Array[] = channels.slice();
  const length = assetInteger(
    input[0]?.length ?? 0,
    1,
    0xffffffff,
    "PCM frame count",
  );
  for (const channel of input) {
    if (!(channel instanceof Float32Array) || channel.length !== length)
      throw invalidAsset("PCM channel data");
  }
  const buffer = new AudioBuffer({ sampleRate, length, numberOfChannels });
  for (const [index, channel] of input.entries()) {
    const samples = buffer.getChannelData(index);
    samples.set(channel);
    // Validate the owned copy so a concurrent writer cannot change it after validation.
    for (const sample of samples) {
      if (!(sample >= -1 && sample <= 1)) throw invalidAsset("PCM sample");
    }
  }
  return buffer;
}
