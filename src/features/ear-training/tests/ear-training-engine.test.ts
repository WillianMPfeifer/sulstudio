import { describe, expect, it } from 'vitest';
import { convertMidiToFrequency } from '../../../shared/utils/music-theory';
import {
  createEarChallengeRound,
  validateSungPitchMatch,
} from '../services/ear-training-engine';

describe('ear-training-engine', () => {
  it('gera rodadas válidas na escala maior a partir de C3 sem sortear uníssono', () => {
    const round = createEarChallengeRound('C3', () => 0.5);

    expect(round.referenceNote.fullName).toBe('C3');
    expect(round.targetNote.midi).toBeGreaterThan(round.referenceNote.midi);
    expect(round.options.map((n) => n.fullName)).toEqual([
      'D3',
      'E3',
      'F3',
      'G3',
      'A3',
      'B3',
      'C4',
    ]);
  });

  it('gera rodadas válidas na escala maior a partir de G3 (com F#4)', () => {
    const round = createEarChallengeRound('G3', () => 0.9);
    expect(round.referenceNote.fullName).toBe('G3');
    expect(round.options.some((n) => n.fullName === 'F#4')).toBe(true);
  });

  it('valida canto afinado na nota exata e com equivalência de oitava', () => {
    const targetMidi = 52; // E3
    const exactFreq = convertMidiToFrequency(targetMidi);
    const octaveUpFreq = convertMidiToFrequency(targetMidi + 12); // E4
    const wrongFreq = convertMidiToFrequency(targetMidi + 1); // F3

    expect(validateSungPitchMatch(exactFreq, targetMidi)).toBe(true);
    expect(validateSungPitchMatch(octaveUpFreq, targetMidi)).toBe(true);
    expect(validateSungPitchMatch(wrongFreq, targetMidi)).toBe(false);
  });
});
