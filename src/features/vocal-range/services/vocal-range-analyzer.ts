import {
  convertMidiToNoteInfo,
  NOTE_NAMES,
  NOTE_NAMES_PT,
  type NoteName,
} from '../../../shared/utils/music-theory';
import type {
  CapoRecommendation,
  GuitarKeySuggestion,
  VocalClassification,
  VocalRangeAnalysis,
} from '../types/vocal-range.types';

interface VoiceArchetype {
  name: string;
  lowMidi: number;
  highMidi: number;
  description: string;
}

interface GuitarKeyProfile {
  keyName: string;
  rootNote: NoteName;
  mode: 'major' | 'minor';
  idealCenterMinMidi: number;
  idealCenterMaxMidi: number;
  chords: string[];
}

const PRACTICAL_DISCLAIMER =
  'Referência prática baseada na amostra captada agora; classificação vocal formal também considera timbre, passagem e conforto prolongado.';

const VOICE_ARCHETYPES: VoiceArchetype[] = [
  {
    name: 'Baixo',
    lowMidi: 40, // E2
    highMidi: 62, // D4
    description: 'Região grave encorpada, muito confortável em registros baixos.',
  },
  {
    name: 'Barítono',
    lowMidi: 45, // A2
    highMidi: 65, // F4
    description: 'Região masculino-média versátil, muito comum no pop/MPB voz e violão.',
  },
  {
    name: 'Tenor',
    lowMidi: 48, // C3
    highMidi: 69, // A4
    description: 'Região médio-aguda com brilho natural em refrões altos.',
  },
  {
    name: 'Contralto',
    lowMidi: 53, // F3
    highMidi: 74, // D5
    description: 'Região grave feminina com timbre quente e boa projeção média.',
  },
  {
    name: 'Mezzo-Soprano',
    lowMidi: 57, // A3
    highMidi: 77, // F5
    description: 'Região médio-aguda feminina muito flexível para repertório acústico.',
  },
  {
    name: 'Soprano',
    lowMidi: 60, // C4
    highMidi: 81, // A5
    description: 'Região aguda com facilidade em melodias altas.',
  },
];

// Campos harmônicos naturais no violão sem pestanas excessivas
const GUITAR_KEY_PROFILES: GuitarKeyProfile[] = [
  {
    keyName: 'Mi Maior (E)',
    rootNote: 'E',
    mode: 'major',
    idealCenterMinMidi: 46,
    idealCenterMaxMidi: 54,
    chords: ['E', 'A', 'B7', 'C#m', 'F#m'],
  },
  {
    keyName: 'Mi Menor (Em)',
    rootNote: 'E',
    mode: 'minor',
    idealCenterMinMidi: 46,
    idealCenterMaxMidi: 55,
    chords: ['Em', 'G', 'D', 'C', 'Am', 'B7'],
  },
  {
    keyName: 'Sol Maior (G)',
    rootNote: 'G',
    mode: 'major',
    idealCenterMinMidi: 50,
    idealCenterMaxMidi: 60,
    chords: ['G', 'C', 'D', 'Em', 'Am'],
  },
  {
    keyName: 'Lá Maior (A)',
    rootNote: 'A',
    mode: 'major',
    idealCenterMinMidi: 52,
    idealCenterMaxMidi: 62,
    chords: ['A', 'D', 'E', 'F#m', 'Bm'],
  },
  {
    keyName: 'Lá Menor (Am)',
    rootNote: 'A',
    mode: 'minor',
    idealCenterMinMidi: 52,
    idealCenterMaxMidi: 63,
    chords: ['Am', 'C', 'G', 'F', 'Dm', 'E7'],
  },
  {
    keyName: 'Dó Maior (C)',
    rootNote: 'C',
    mode: 'major',
    idealCenterMinMidi: 55,
    idealCenterMaxMidi: 66,
    chords: ['C', 'F', 'G', 'Am', 'Dm', 'Em'],
  },
  {
    keyName: 'Ré Maior (D)',
    rootNote: 'D',
    mode: 'major',
    idealCenterMinMidi: 57,
    idealCenterMaxMidi: 68,
    chords: ['D', 'G', 'A', 'Bm', 'Em'],
  },
  {
    keyName: 'Ré Menor (Dm)',
    rootNote: 'D',
    mode: 'minor',
    idealCenterMinMidi: 56,
    idealCenterMaxMidi: 67,
    chords: ['Dm', 'Bb', 'C', 'F', 'Gm', 'A7'],
  },
];

const OPEN_GUITAR_SHAPES: NoteName[] = ['G', 'C', 'D', 'A', 'E'];

/**
 * Filtra ruídos isolados e retorna o extremo confiável (grave ou agudo) das amostras MIDI.
 * Exige um pequeno cluster próximo ao extremo para evitar falsos picos de 1 frame.
 * @param midiSamples Lista de valores MIDI coletados durante a etapa.
 * @param target 'low' para nota mais grave ou 'high' para nota mais aguda.
 * @returns MIDI inteiro confiável ou null se houver amostras insuficientes.
 */
export function extractReliableExtremeMidi(
  midiSamples: number[],
  target: 'low' | 'high'
): number | null {
  const valid = midiSamples
    .filter((value) => Number.isFinite(value) && value >= 36 && value <= 84)
    .sort((a, b) => a - b);

  if (valid.length < 3) {
    return null;
  }

  // Percentis 8% e 92% eliminam espículas isoladas mantendo a extensão real cantada
  const percentileIndex =
    target === 'low'
      ? Math.floor(valid.length * 0.08)
      : Math.min(valid.length - 1, Math.floor(valid.length * 0.92));

  const picked = valid[percentileIndex];
  return picked !== undefined ? Math.round(picked) : null;
}

/**
 * Classifica aproximadamente o tipo vocal com base no centro e extremos da extensão captada.
 * @param lowestMidi Nota mais grave registrada (MIDI).
 * @param highestMidi Nota mais aguda registrada (MIDI).
 * @returns Classificação aproximada com aviso prático.
 */
export function classifyVocalRange(
  lowestMidi: number,
  highestMidi: number
): VocalClassification {
  const userCenter = (lowestMidi + highestMidi) / 2;

  let bestMatch = VOICE_ARCHETYPES[1] as VoiceArchetype;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const archetype of VOICE_ARCHETYPES) {
    const archetypeCenter = (archetype.lowMidi + archetype.highMidi) / 2;
    const score =
      Math.abs(userCenter - archetypeCenter) * 1.6 +
      Math.abs(lowestMidi - archetype.lowMidi) * 0.5 +
      Math.abs(highestMidi - archetype.highMidi) * 0.5;

    if (score < bestScore) {
      bestScore = score;
      bestMatch = archetype;
    }
  }

  return {
    name: bestMatch.name,
    description: bestMatch.description,
    disclaimer: PRACTICAL_DISCLAIMER,
  };
}

/**
 * Seleciona os 4 campos harmônicos mais confortáveis no violão para a tessitura detectada.
 * @param comfortableCenterMidi Centro confortável da voz do usuário em MIDI.
 * @returns Lista ordenada de sugestões de tonalidades e acordes básicos.
 */
export function suggestGuitarKeys(comfortableCenterMidi: number): GuitarKeySuggestion[] {
  const ranked = GUITAR_KEY_PROFILES.map((profile) => {
    const profileMid = (profile.idealCenterMinMidi + profile.idealCenterMaxMidi) / 2;
    // Considera equivalência de oitava caso o cantor cante 1 oitava acima do padrão base
    const directDistance = Math.abs(comfortableCenterMidi - profileMid);
    const octaveShiftedDistance = Math.abs(comfortableCenterMidi - 12 - profileMid);
    const score = Math.min(directDistance, octaveShiftedDistance + 2);
    return { profile, score };
  }).sort((a, b) => a.score - b.score);

  return ranked.slice(0, 4).map(({ profile }) => ({
    keyName: profile.keyName,
    rootNote: profile.rootNote,
    mode: profile.mode,
    chords: profile.chords,
    reason:
      profile.mode === 'major'
        ? 'Acordes abertos confortáveis com boa margem para refrões.'
        : 'Campo harmônico menor natural com trocas fluidas no braço do violão.',
  }));
}

/**
 * Calcula quantas casas usar no capotraste quando a música original está muito aguda,
 * propondo um formato de acorde aberto (G, C, D, A ou E) para baixar o tom sem pestanas.
 * @param originalKey Tom original da música (ex.: "C", "A", "E").
 * @param preferredRoots Lista de tônicas confortáveis para a voz do usuário.
 * @returns Recomendação prática de capotraste e formato de acordes.
 */
export function calculateCapoRecommendation(
  originalKey: NoteName,
  preferredRoots: NoteName[]
): CapoRecommendation {
  const originalIndex = NOTE_NAMES.indexOf(originalKey);
  const candidateTargets = preferredRoots.length > 0 ? preferredRoots : (['G', 'C', 'D'] as NoteName[]);

  // Escolhe a tônica confortável que baixa entre 2 e 5 semitons do tom original (ajuste típico para músicas agudas)
  let bestTarget: NoteName = candidateTargets[0] ?? 'G';
  let bestDown = 3;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (const target of candidateTargets) {
    const targetIndex = NOTE_NAMES.indexOf(target);
    const semitonesDown = (originalIndex - targetIndex + 12) % 12;
    const effectiveDown = semitonesDown === 0 ? 0 : semitonesDown;
    const penalty =
      effectiveDown >= 2 && effectiveDown <= 5
        ? Math.abs(effectiveDown - 3)
        : effectiveDown === 0
          ? 2.5
          : Math.abs(effectiveDown - 3) + 4;

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestTarget = target;
      bestDown = effectiveDown;
    }
  }

  // Encontra o formato aberto (G, C, D, A, E) que exige o menor capotraste (0 a 7 casas)
  const targetIndex = NOTE_NAMES.indexOf(bestTarget);
  let bestShape: NoteName = 'G';
  let bestCapo = 0;

  let lowestCapo = 12;
  for (const shape of OPEN_GUITAR_SHAPES) {
    const shapeIndex = NOTE_NAMES.indexOf(shape);
    const fret = (targetIndex - shapeIndex + 12) % 12;
    if (fret <= 7 && fret < lowestCapo) {
      lowestCapo = fret;
      bestShape = shape;
      bestCapo = fret;
    }
  }

  const targetPt = NOTE_NAMES_PT[bestTarget];
  const shapePt = NOTE_NAMES_PT[bestShape];
  const originalPt = NOTE_NAMES_PT[originalKey];

  const summary =
    bestDown === 0
      ? `O tom original ${originalPt} (${originalKey}) já encaixa bem na sua região. ${
          bestCapo === 0
            ? `Toque em formato de ${shapePt} (${bestShape}) sem capotraste.`
            : `Se quiser acordes mais fáceis, use capotraste na ${bestCapo}ª casa tocando em formato de ${shapePt} (${bestShape}).`
        }`
      : `Para deixar a música ${bestDown} semitons mais confortável (de ${originalPt} para ${targetPt}), ${
          bestCapo === 0
            ? `toque direto em ${shapePt} (${bestShape}) sem capotraste.`
            : `coloque o capotraste na ${bestCapo}ª casa e toque os acordes no formato de ${shapePt} (${bestShape}).`
        }`;

  return {
    originalKey,
    targetSoundingKey: bestTarget,
    guitarShapeKey: bestShape,
    capoFret: bestCapo,
    semitonesDown: bestDown,
    summary,
  };
}

/**
 * Executa a análise completa da extensão vocal capturada nas etapas grave e aguda.
 * @param lowPhaseMidis Amostras MIDI coletadas nos primeiros 6 segundos.
 * @param highPhaseMidis Amostras MIDI coletadas nos 6 segundos finais.
 * @returns Análise vocal completa ou null se os dados forem insuficientes.
 */
export function analyzeVocalRange(
  lowPhaseMidis: number[],
  highPhaseMidis: number[]
): VocalRangeAnalysis | null {
  const combined = [...lowPhaseMidis, ...highPhaseMidis];
  const lowMidi =
    extractReliableExtremeMidi(lowPhaseMidis, 'low') ??
    extractReliableExtremeMidi(combined, 'low');
  const highMidi =
    extractReliableExtremeMidi(highPhaseMidis, 'high') ??
    extractReliableExtremeMidi(combined, 'high');

  if (lowMidi === null || highMidi === null) {
    return null;
  }

  const normalizedLow = Math.min(lowMidi, highMidi);
  const normalizedHigh = Math.max(lowMidi, highMidi);
  const spanSemitones = normalizedHigh - normalizedLow;
  // Centro confortável fica levemente abaixo do ponto médio absoluto para preservar fôlego
  const comfortableCenterMidi = Math.round(normalizedLow + spanSemitones * 0.45);

  return {
    lowestNote: convertMidiToNoteInfo(normalizedLow),
    highestNote: convertMidiToNoteInfo(normalizedHigh),
    comfortableCenterNote: convertMidiToNoteInfo(comfortableCenterMidi),
    spanSemitones,
    classification: classifyVocalRange(normalizedLow, normalizedHigh),
    suggestedKeys: suggestGuitarKeys(comfortableCenterMidi),
  };
}
