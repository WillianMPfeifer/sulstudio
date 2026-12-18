import { METRONOME_MAX_BPM, METRONOME_MIN_BPM } from '../types/metronome.types';

const TAP_RESET_GAP_MS = 2200;
const MAX_TAP_SAMPLES = 6;

export interface TapTempoResult {
  timestamps: number[];
  bpm: number | null;
}

/**
 * Registra um novo toque de Tap Tempo e calcula o BPM médio dos últimos intervalos,
 * descartando automaticamente toques antigos após pausa longa (>2,2s).
 * @param previousTimestamps Lista de timestamps anteriores (em ms).
 * @param currentTimestamp Timestamp do toque atual (em ms).
 * @returns Novo histórico de timestamps e BPM calculado (limitado entre 50 e 180).
 */
export function registerTapTimestamp(
  previousTimestamps: number[],
  currentTimestamp: number
): TapTempoResult {
  const lastTap = previousTimestamps[previousTimestamps.length - 1];
  const isFreshSequence =
    lastTap === undefined || currentTimestamp - lastTap > TAP_RESET_GAP_MS;

  const updatedTimestamps = isFreshSequence
    ? [currentTimestamp]
    : [...previousTimestamps, currentTimestamp].slice(-MAX_TAP_SAMPLES);

  if (updatedTimestamps.length < 2) {
    return { timestamps: updatedTimestamps, bpm: null };
  }

  let intervalSumMs = 0;
  for (let i = 1; i < updatedTimestamps.length; i += 1) {
    const prev = updatedTimestamps[i - 1] ?? 0;
    const curr = updatedTimestamps[i] ?? 0;
    intervalSumMs += curr - prev;
  }

  const averageIntervalMs = intervalSumMs / (updatedTimestamps.length - 1);
  if (averageIntervalMs <= 0) {
    return { timestamps: updatedTimestamps, bpm: null };
  }

  const rawBpm = Math.round(60000 / averageIntervalMs);
  const clampedBpm = Math.max(METRONOME_MIN_BPM, Math.min(METRONOME_MAX_BPM, rawBpm));

  return {
    timestamps: updatedTimestamps,
    bpm: clampedBpm,
  };
}
