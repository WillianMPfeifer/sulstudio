import type { NoteInfo } from '../../../shared/utils/music-theory';

export type ReferenceRootOption = 'C3' | 'G3';

export type ChallengeStatus = 'idle' | 'awaiting' | 'correct' | 'wrong';

export type AnswerMethod = 'click' | 'voice';

export interface EarChallengeRound {
  referenceNote: NoteInfo;
  targetNote: NoteInfo;
  intervalSemitones: number;
  intervalLabelPt: string;
  options: NoteInfo[];
}

export interface ChallengeScore {
  correct: number;
  attempts: number;
  streak: number;
}
