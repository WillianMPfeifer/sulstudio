import {
  convertFrequencyToMidi,
  getIntervalLabelPt,
  getMajorScaleNotes,
  parseNoteNameToMidi,
} from '../../../shared/utils/music-theory';
import type {
  EarChallengeRound,
  ReferenceRootOption,
} from '../types/ear-training.types';

const DEFAULT_VOCAL_TOLERANCE_CENTS = 35;

/**
 * Cria uma nova rodada do desafio de percepção usando C3 ou G3 como referência
 * e sorteando uma segunda nota dentro da escala maior ascendente (exceto uníssono).
 * @param referenceRoot Nota de referência escolhida ("C3" ou "G3").
 * @param randomFn Gerador aleatório injetável para determinismo em testes unitários.
 * @returns Rodada completa com nota de referência, alvo, intervalo e opções da escala.
 */
export function createEarChallengeRound(
  referenceRoot: ReferenceRootOption,
  randomFn: () => number = Math.random
): EarChallengeRound {
  const rootMidi = parseNoteNameToMidi(referenceRoot);
  const scaleNotes = getMajorScaleNotes(rootMidi);
  const referenceNote = scaleNotes[0]!;
  // Exclui o uníssono (índice 0) para que o aluno pratique intervalos reais da escala maior
  const candidateTargets = scaleNotes.slice(1);
  const randomIndex = Math.min(
    candidateTargets.length - 1,
    Math.floor(Math.max(0, randomFn()) * candidateTargets.length)
  );
  const targetNote = candidateTargets[randomIndex]!;
  const intervalSemitones = targetNote.midi - referenceNote.midi;

  return {
    referenceNote,
    targetNote,
    intervalSemitones,
    intervalLabelPt: getIntervalLabelPt(intervalSemitones),
    options: candidateTargets,
  };
}

/**
 * Valida se uma frequência cantada pelo usuário corresponde à nota alvo do desafio,
 * aceitando tolerância em cents e equivalência de oitava (para vozes mais agudas/graves).
 * @param detectedFrequency Frequência fundamental detectada no microfone em Hz.
 * @param targetMidi Número MIDI da nota alvo esperada.
 * @param toleranceCents Tolerância máxima em cents (padrão: ±35 cents).
 * @returns true se a voz estiver afinada na classe de nota esperada.
 */
export function validateSungPitchMatch(
  detectedFrequency: number,
  targetMidi: number,
  toleranceCents: number = DEFAULT_VOCAL_TOLERANCE_CENTS
): boolean {
  if (!Number.isFinite(detectedFrequency) || detectedFrequency <= 0) {
    return false;
  }

  const sungMidi = convertFrequencyToMidi(detectedFrequency);
  // Diferença circular por oitava (módulo 12) permite validar vozes femininas/masculinas
  const semitoneDiff = (((sungMidi - targetMidi) % 12) + 18) % 12 - 6;
  const centsError = Math.abs(semitoneDiff * 100);

  return centsError <= toleranceCents;
}
