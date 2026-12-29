import { expect, it } from "vitest";
import { waveformPeaks } from "../../packages/web/src/waveform";

function audio(...channels: number[][]) {
  const data = channels.map((channel) => Float32Array.from(channel));
  return {
    numberOfChannels: data.length,
    length: data[0]?.length,
    sampleRate: 8,
    getChannelData: (i: number) => data[i],
  } as AudioBuffer;
}

it("keeps isolated peaks and the final uneven bucket without cancelling opposite channels", () => {
  const buffer = audio(
    [0, -0.5, 0, 0, -0.25, 0, 0],
    [0, 0.5, 0, 0, 0, 0, 1.25],
  );
  const peaks = waveformPeaks(buffer, 3);
  expect(peaks).toEqual(Float32Array.of(0.5, 0, 1.25));
  peaks.fill(0);
  expect(waveformPeaks(buffer, 3, { channel: 0 })).toEqual(
    Float32Array.of(0.5, 0, 0.25),
  );
  expect(waveformPeaks(buffer, 3, { channel: 1 })).toEqual(
    Float32Array.of(0.5, 0, 1.25),
  );
});

it("clips a half-open range to sample times without inventing frames", () => {
  const buffer = audio([1, 0, 0, -0.25, 0.5, 0.75]);
  expect([
    ...waveformPeaks(buffer, 40, { offset: 0.0625, duration: 0.4375 }),
  ]).toEqual([0, 0, 0.25]);
  expect([...waveformPeaks(buffer, 2, { offset: 0.5, duration: 4 })]).toEqual([
    0.5, 0.75,
  ]);
  expect(waveformPeaks(buffer, 2, { offset: 0.75 })).toHaveLength(0);
  expect(
    waveformPeaks(buffer, 2, { offset: 0.001, duration: 0.001 }),
  ).toHaveLength(0);
  expect([...waveformPeaks(audio([0, 0, 0]), 2)]).toEqual([0, 0]);
});

it("rejects invalid counts, selections and nonfinite samples", () => {
  const buffer = audio([0, NaN]);
  for (const count of [-1, 0, NaN, Infinity, 1.5]) {
    expect(() => waveformPeaks(buffer, count)).toThrow("bin count");
  }
  for (const options of [
    { channel: -1 },
    { channel: 1 },
    { channel: 0.1 },
    { duration: 0 },
    { duration: Infinity },
    { offset: NaN },
    { offset: -1 },
  ]) {
    expect(() => waveformPeaks(audio([0]), 2, options)).toThrow(
      expect.objectContaining({ code: "INVALID_VALUE" }),
    );
  }
  expect(() => waveformPeaks(buffer, 1)).toThrow("sample");
});

it("keeps decimal clip boundaries aligned to whole frames", () => {
  const buffer = Object.assign(audio([0, 0.5, 0.25, 1]), { sampleRate: 10 });
  expect([...waveformPeaks(buffer, 4, { offset: 0.1, duration: 0.2 })]).toEqual(
    [0.5, 0.25],
  );
});
