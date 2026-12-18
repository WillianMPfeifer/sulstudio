import type { MetronomeBeatEvent, TimeSignature } from '../../../audio/metronomeEngine';

export interface MetronomeUiState {
  bpm: number;
  timeSignature: TimeSignature;
  antiFreezeEnabled: boolean;
  volume: number;
  isRunning: boolean;
  lastBeat: MetronomeBeatEvent | null;
}

export const METRONOME_MIN_BPM = 50;
export const METRONOME_MAX_BPM = 180;
export const AVAILABLE_TIME_SIGNATURES: TimeSignature[] = ['4/4', '3/4', '6/8'];
