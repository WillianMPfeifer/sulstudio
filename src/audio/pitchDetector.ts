import {
  convertFrequencyToPitchDetails,
  type PitchNoteDetails,
} from '../shared/utils/music-theory';

export interface PitchDetectorOptions {
  minFrequency?: number;
  maxFrequency?: number;
  rmsThreshold?: number;
  yinThreshold?: number;
}

export interface PitchDetectionResult {
  frequency: number | null;
  clarity: number;
  rms: number;
  note: PitchNoteDetails | null;
}

const DEFAULT_MIN_FREQUENCY = 65; // C2 (~65.41 Hz)
const DEFAULT_MAX_FREQUENCY = 1000; // B5 (~987.77 Hz)
const DEFAULT_RMS_THRESHOLD = 0.015;
const DEFAULT_YIN_THRESHOLD = 0.15;
const MAX_FALLBACK_CMNDF = 0.35;

/**
 * Calcula o volume RMS (Root Mean Square) de um buffer temporal de áudio.
 * @param buffer Amostras de áudio normalizadas entre -1 e 1.
 * @returns Valor RMS entre 0 e 1.
 */
export function calculateRms(buffer: Float32Array): number {
  if (buffer.length === 0) {
    return 0;
  }

  let sumOfSquares = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    const sample = buffer[i] ?? 0;
    sumOfSquares += sample * sample;
  }

  return Math.sqrt(sumOfSquares / buffer.length);
}

/**
 * Calcula a função de diferença normalizada cumulativa (CMNDF) do algoritmo YIN.
 * Mantém a janela de integração constante para evitar viés em frequências graves.
 */
function buildYinCmndf(
  buffer: Float32Array,
  maxLag: number,
  scratchBuffer?: Float32Array
): Float32Array {
  const halfSize = Math.floor(buffer.length / 2);
  const effectiveMaxLag = Math.min(maxLag, halfSize - 1);
  const cmndf =
    scratchBuffer && scratchBuffer.length >= effectiveMaxLag + 1
      ? scratchBuffer
      : new Float32Array(effectiveMaxLag + 1);

  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= effectiveMaxLag; tau += 1) {
    let difference = 0;
    for (let j = 0; j < halfSize; j += 1) {
      const delta = (buffer[j] ?? 0) - (buffer[j + tau] ?? 0);
      difference += delta * delta;
    }

    runningSum += difference;
    cmndf[tau] = runningSum === 0 ? 1 : (difference * tau) / runningSum;
  }

  return cmndf;
}

/**
 * Localiza o melhor atraso (tau) abaixo do limiar YIN ou cai para o mínimo global confiável.
 */
function findBestLag(
  cmndf: Float32Array,
  minLag: number,
  maxLag: number,
  yinThreshold: number
): number {
  for (let tau = minLag; tau <= maxLag; tau += 1) {
    const value = cmndf[tau] ?? 1;
    if (value < yinThreshold) {
      let localMinTau = tau;
      while (
        localMinTau + 1 <= maxLag &&
        (cmndf[localMinTau + 1] ?? 1) < (cmndf[localMinTau] ?? 1)
      ) {
        localMinTau += 1;
      }
      return localMinTau;
    }
  }

  let bestTau = -1;
  let minValue = MAX_FALLBACK_CMNDF;
  for (let tau = minLag; tau <= maxLag; tau += 1) {
    const value = cmndf[tau] ?? 1;
    if (value < minValue) {
      minValue = value;
      bestTau = tau;
    }
  }

  return bestTau;
}

/**
 * Refina o índice de atraso discreto usando interpolação parabólica de 3 pontos
 * para atingir precisão sub-amostra (essencial em notas agudas).
 */
function interpolateParabolicLag(
  cmndf: Float32Array,
  tau: number,
  maxLag: number
): number {
  if (tau <= 1 || tau >= maxLag) {
    return tau;
  }

  const prev = cmndf[tau - 1] ?? 1;
  const current = cmndf[tau] ?? 1;
  const next = cmndf[tau + 1] ?? 1;
  const denominator = 2 * (prev - 2 * current + next);

  if (denominator === 0) {
    return tau;
  }

  return tau + (prev - next) / denominator;
}

/**
 * Detecta a frequência fundamental (f0) de voz ou violão usando o algoritmo YIN
 * com gate de volume RMS para evitar falsas detecções no silêncio.
 * @param buffer Buffer temporal extraído do AnalyserNode.
 * @param sampleRate Taxa de amostragem do AudioContext em Hz.
 * @param options Limites de frequência, gate RMS e limiar YIN opcionais.
 * @returns Frequência detectada, clareza (0-1), RMS e detalhes da nota musical.
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  options: PitchDetectorOptions = {}
): PitchDetectionResult {
  const minFrequency = options.minFrequency ?? DEFAULT_MIN_FREQUENCY;
  const maxFrequency = options.maxFrequency ?? DEFAULT_MAX_FREQUENCY;
  const rmsThreshold = options.rmsThreshold ?? DEFAULT_RMS_THRESHOLD;
  const yinThreshold = options.yinThreshold ?? DEFAULT_YIN_THRESHOLD;

  const rms = calculateRms(buffer);
  if (rms < rmsThreshold || buffer.length < 64 || sampleRate <= 0) {
    return { frequency: null, clarity: 0, rms, note: null };
  }

  const halfSize = Math.floor(buffer.length / 2);
  const minLag = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const maxLag = Math.min(halfSize - 1, Math.ceil(sampleRate / minFrequency));

  if (minLag >= maxLag) {
    return { frequency: null, clarity: 0, rms, note: null };
  }

  const cmndf = buildYinCmndf(buffer, maxLag);
  const bestLag = findBestLag(cmndf, minLag, maxLag, yinThreshold);

  if (bestLag === -1) {
    return { frequency: null, clarity: 0, rms, note: null };
  }

  const refinedLag = interpolateParabolicLag(cmndf, bestLag, maxLag);
  const frequency = sampleRate / refinedLag;

  if (frequency < minFrequency || frequency > maxFrequency || !Number.isFinite(frequency)) {
    return { frequency: null, clarity: 0, rms, note: null };
  }

  const clarity = Math.max(0, Math.min(1, 1 - (cmndf[bestLag] ?? 1)));
  return {
    frequency,
    clarity,
    rms,
    note: convertFrequencyToPitchDetails(frequency),
  };
}
