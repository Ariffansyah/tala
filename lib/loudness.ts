const SPEECH_LOW_HZ = 300;
const SPEECH_HIGH_HZ = 3000;
const BLACKMAN_POWER = 0.3046;

export function aWeight(hz: number) {
  const f = hz * hz;
  const gain =
    (12194 ** 2 * f * f) /
    ((f + 20.6 ** 2) * Math.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2));
  return 1.585 * gain * gain;
}

export function loudnessMeter(hzPerBin: number, binCount: number) {
  const weights = Float64Array.from({ length: binCount }, (_, bin) => aWeight(bin * hzPerBin));
  const firstBin = Math.ceil(SPEECH_LOW_HZ / hzPerBin);
  const lastBin = Math.floor(SPEECH_HIGH_HZ / hzPerBin);
  return (spectrumDb: Float32Array) => {
    let total = 0;
    let band = 0;
    for (let bin = 1; bin < binCount; bin += 1) {
      const power = (2 / BLACKMAN_POWER) * 10 ** (spectrumDb[bin] / 10);
      total += power * weights[bin];
      if (bin >= firstBin && bin <= lastBin) band += power;
    }
    return { total, band };
  };
}
