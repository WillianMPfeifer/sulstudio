import { describe, expect, it } from 'vitest';
import { calculateRms, detectPitch } from '../../../audio/pitchDetector';
import { getTuningZone } from '../types/tuner.types';

function createSineWave(
  frequency: number,
  sampleRate: number,
  length: number,
  amplitude = 0.5
): Float32Array {
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    buffer[i] = amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  return buffer;
}

function createHarmonicVoiceWave(
  frequency: number,
  sampleRate: number,
  length: number
): Float32Array {
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    buffer[i] =
      0.45 * Math.sin(2 * Math.PI * frequency * t) +
      0.28 * Math.sin(2 * Math.PI * frequency * 2 * t) +
      0.15 * Math.sin(2 * Math.PI * frequency * 3 * t);
  }
  return buffer;
}

describe('pitchDetector (YIN)', () => {
  const sampleRate = 48000;
  const bufferSize = 4096;

  it('detecta A4 (440 Hz) com precisão menor que 1 Hz e 0 cents', () => {
    const buffer = createSineWave(440, sampleRate, bufferSize);
    const result = detectPitch(buffer, sampleRate);

    expect(result.frequency).not.toBeNull();
    expect(Math.abs((result.frequency ?? 0) - 440)).toBeLessThan(1);
    expect(result.note?.fullName).toBe('A4');
    expect(Math.abs(result.note?.cents ?? 99)).toBeLessThanOrEqual(2);
  });

  it('detecta corda Mi grave do violão (E2 ≈ 82.41 Hz) corretamente', () => {
    const buffer = createSineWave(82.41, sampleRate, bufferSize);
    const result = detectPitch(buffer, sampleRate);

    expect(result.note?.fullName).toBe('E2');
    expect(Math.abs((result.frequency ?? 0) - 82.41)).toBeLessThan(1);
  });

  it('mantém a fundamental sem erro de oitava em ondas ricas em harmônicos (voz/violão)', () => {
    const buffer = createHarmonicVoiceWave(196, sampleRate, bufferSize); // G3
    const result = detectPitch(buffer, sampleRate);

    expect(result.note?.fullName).toBe('G3');
    expect(Math.abs((result.frequency ?? 0) - 196)).toBeLessThan(1.5);
  });

  it('ignora sinais abaixo do RMS gate no silêncio', () => {
    const quietBuffer = createSineWave(440, sampleRate, bufferSize, 0.002);
    const result = detectPitch(quietBuffer, sampleRate, { rmsThreshold: 0.015 });

    expect(calculateRms(quietBuffer)).toBeLessThan(0.015);
    expect(result.frequency).toBeNull();
    expect(result.note).toBeNull();
  });

  it('classifica corretamente as zonas de afinação em cents', () => {
    expect(getTuningZone(null)).toBe('idle');
    expect(getTuningZone(0)).toBe('in-tune');
    expect(getTuningZone(-10)).toBe('in-tune');
    expect(getTuningZone(11)).toBe('close');
    expect(getTuningZone(-25)).toBe('close');
    expect(getTuningZone(26)).toBe('off');
    expect(getTuningZone(-42)).toBe('off');
  });
});
