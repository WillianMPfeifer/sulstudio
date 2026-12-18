import type { PitchNoteDetails } from '../../../shared/utils/music-theory';

export type TuningZone = 'idle' | 'in-tune' | 'close' | 'off';

export interface PitchHistoryPoint {
  timestamp: number;
  midi: number | null;
  cents: number | null;
}

export interface TunerDisplayState {
  note: PitchNoteDetails | null;
  smoothedCents: number;
  clarity: number;
}

/**
 * Classifica o desvio em cents nas 3 zonas visuais de afinação exigidas:
 * verde (±10), amarelo (±11 a ±25) e vermelho (>25).
 * @param cents Desvio atual em cents (-50 a +50), ou null quando em silêncio.
 * @returns Zona semântica de afinação.
 */
export function getTuningZone(cents: number | null): TuningZone {
  if (cents === null) {
    return 'idle';
  }

  const absCents = Math.abs(cents);
  if (absCents <= 10) {
    return 'in-tune';
  }
  if (absCents <= 25) {
    return 'close';
  }
  return 'off';
}
