export const A4_FREQUENCY = 440;
export const A4_MIDI = 69;

export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export type NoteName = (typeof NOTE_NAMES)[number];

export const NOTE_NAMES_PT: Record<NoteName, string> = {
  C: 'Dó',
  'C#': 'Dó#',
  D: 'Ré',
  'D#': 'Ré#',
  E: 'Mi',
  F: 'Fá',
  'F#': 'Fá#',
  G: 'Sol',
  'G#': 'Sol#',
  A: 'Lá',
  'A#': 'Lá#',
  B: 'Si',
};

export const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12] as const;

export const INTERVAL_LABELS_PT: Record<number, string> = {
  0: 'Uníssono (1ª)',
  2: '2ª Maior',
  4: '3ª Maior',
  5: '4ª Justa',
  7: '5ª Justa',
  9: '6ª Maior',
  11: '7ª Maior',
  12: 'Oitava (8ª)',
};

export interface NoteInfo {
  midi: number;
  noteName: NoteName;
  octave: number;
  fullName: string;
  labelPt: string;
  frequency: number;
}

export interface PitchNoteDetails extends NoteInfo {
  detectedFrequency: number;
  cents: number;
}

/**
 * Converte uma frequência em Hz para o valor MIDI contínuo (com casas decimais).
 * @param frequency Frequência fundamental em Hz (deve ser > 0).
 * @returns Número MIDI contínuo (ex.: 69 para A4 = 440 Hz).
 * @throws Error se a frequência não for positiva ou finita.
 */
export function convertFrequencyToMidi(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new Error(`Frequência inválida para conversão MIDI: ${frequency}`);
  }
  return A4_MIDI + 12 * Math.log2(frequency / A4_FREQUENCY);
}

/**
 * Converte um número MIDI inteiro ou fracionário em frequência em Hz (temperamento igual).
 * @param midi Número MIDI (ex.: 69 para A4).
 * @returns Frequência correspondente em Hz.
 */
export function convertMidiToFrequency(midi: number): number {
  return A4_FREQUENCY * Math.pow(2, (midi - A4_MIDI) / 12);
}

/**
 * Monta metadados completos de uma nota musical a partir de seu número MIDI inteiro.
 * @param midi Número MIDI inteiro.
 * @returns Objeto com nome cifrado, nome em português, oitava e frequência alvo.
 */
export function convertMidiToNoteInfo(midi: number): NoteInfo {
  const roundedMidi = Math.round(midi);
  // Módulo positivo garante indexação segura mesmo para valores MIDI baixos
  const noteIndex = ((roundedMidi % 12) + 12) % 12;
  const noteName = NOTE_NAMES[noteIndex] ?? 'C';
  const octave = Math.floor(roundedMidi / 12) - 1;

  return {
    midi: roundedMidi,
    noteName,
    octave,
    fullName: `${noteName}${octave}`,
    labelPt: `${NOTE_NAMES_PT[noteName]}${octave}`,
    frequency: convertMidiToFrequency(roundedMidi),
  };
}

/**
 * Converte uma frequência detectada em nota mais próxima e desvio em cents (-50 a +50).
 * @param frequency Frequência fundamental detectada em Hz.
 * @returns Detalhes musicais da nota mais próxima e o desvio em cents.
 */
export function convertFrequencyToPitchDetails(frequency: number): PitchNoteDetails {
  const exactMidi = convertFrequencyToMidi(frequency);
  const nearestMidi = Math.round(exactMidi);
  const rawCents = Math.round((exactMidi - nearestMidi) * 100);
  const cents = Math.max(-50, Math.min(50, rawCents));
  const noteInfo = convertMidiToNoteInfo(nearestMidi);

  return {
    ...noteInfo,
    detectedFrequency: frequency,
    cents,
  };
}

/**
 * Converte uma cifra com oitava (ex.: "C3", "F#4") em seu número MIDI inteiro.
 * @param fullName Nome cifrado da nota com oitava.
 * @returns Número MIDI correspondente.
 * @throws Error se o formato da nota for inválido.
 */
export function parseNoteNameToMidi(fullName: string): number {
  const match = /^([A-G]#?)(-?\d+)$/.exec(fullName.trim().toUpperCase());
  if (!match) {
    throw new Error(`Formato de nota inválido: "${fullName}"`);
  }

  const noteSymbol = match[1] as NoteName;
  const octave = Number(match[2]);
  const noteIndex = NOTE_NAMES.indexOf(noteSymbol);
  if (noteIndex === -1) {
    throw new Error(`Nota desconhecida: "${noteSymbol}"`);
  }

  return (octave + 1) * 12 + noteIndex;
}

/**
 * Retorna a escala maior ascendente (8 graus, incluindo a oitava) a partir de uma tônica MIDI.
 * @param rootMidi Número MIDI da nota tônica.
 * @returns Lista de notas da escala maior.
 */
export function getMajorScaleNotes(rootMidi: number): NoteInfo[] {
  return MAJOR_SCALE_INTERVALS.map((semitones) => convertMidiToNoteInfo(rootMidi + semitones));
}

/**
 * Retorna o nome em português de um intervalo em semitons dentro da escala maior.
 * @param semitones Distância em semitons entre duas notas.
 * @returns Nome legível do intervalo em português.
 */
export function getIntervalLabelPt(semitones: number): string {
  return INTERVAL_LABELS_PT[semitones] ?? `${semitones} semitons`;
}

/**
 * Constrói os conjuntos de notas de referência da 3ª (C3–B3) e 4ª oitava (C4–G4).
 * @returns Dois arrays separados por oitava para o diapasão digital.
 */
export function buildReferenceNotes(): {
  thirdOctave: NoteInfo[];
  fourthOctave: NoteInfo[];
} {
  const thirdOctave: NoteInfo[] = [];
  for (let midi = 48; midi <= 59; midi += 1) {
    thirdOctave.push(convertMidiToNoteInfo(midi));
  }

  const fourthOctave: NoteInfo[] = [];
  for (let midi = 60; midi <= 67; midi += 1) {
    fourthOctave.push(convertMidiToNoteInfo(midi));
  }

  return { thirdOctave, fourthOctave };
}
