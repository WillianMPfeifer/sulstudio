import type { NoteInfo, NoteName } from '../../../shared/utils/music-theory';

export type VocalWizardPhase = 'idle' | 'low' | 'high' | 'result';

export interface VocalClassification {
  name: string;
  description: string;
  disclaimer: string;
}

export interface GuitarKeySuggestion {
  keyName: string;
  rootNote: NoteName;
  mode: 'major' | 'minor';
  chords: string[];
  reason: string;
}

export interface CapoRecommendation {
  originalKey: NoteName;
  targetSoundingKey: NoteName;
  guitarShapeKey: NoteName;
  capoFret: number;
  semitonesDown: number;
  summary: string;
}

export interface VocalRangeAnalysis {
  lowestNote: NoteInfo;
  highestNote: NoteInfo;
  comfortableCenterNote: NoteInfo;
  spanSemitones: number;
  classification: VocalClassification;
  suggestedKeys: GuitarKeySuggestion[];
}
