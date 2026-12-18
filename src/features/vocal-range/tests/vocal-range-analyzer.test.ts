import { describe, expect, it } from 'vitest';
import { NOTE_NAMES } from '../../../shared/utils/music-theory';
import {
  analyzeVocalRange,
  calculateCapoRecommendation,
  extractReliableExtremeMidi,
} from '../services/vocal-range-analyzer';

describe('vocal-range-analyzer', () => {
  it('filtra picos isolados ao extrair extremo grave e agudo', () => {
    const lowSamples = [36, 45, 45, 45, 46, 47, 48, 48, 49, 50, 50, 51, 52];
    const highSamples = [55, 58, 60, 62, 63, 64, 64, 64, 64, 64, 64, 64, 80];

    expect(extractReliableExtremeMidi(lowSamples, 'low')).toBe(45);
    expect(extractReliableExtremeMidi(highSamples, 'high')).toBe(64);
  });

  it('analisa extensão típica de barítono (A2 até E4) e sugere tonalidades no violão', () => {
    const lowSamples = Array.from({ length: 20 }, (_, i) => 45 + (i % 5));
    const highSamples = Array.from({ length: 20 }, (_, i) => 60 + (i % 5));

    const analysis = analyzeVocalRange(lowSamples, highSamples);
    expect(analysis).not.toBeNull();
    expect(analysis?.lowestNote.fullName).toBe('A2');
    expect(analysis?.highestNote.fullName).toBe('E4');
    expect(analysis?.classification.name).toBe('Barítono');
    expect(analysis?.suggestedKeys.length).toBeGreaterThanOrEqual(3);
  });

  it('calcula capotraste matematicamente consistente com o tom soado', () => {
    const recommendation = calculateCapoRecommendation('C', ['G', 'A', 'E']);
    const shapeIdx = NOTE_NAMES.indexOf(recommendation.guitarShapeKey);
    const targetIdx = NOTE_NAMES.indexOf(recommendation.targetSoundingKey);

    expect(recommendation.capoFret).toBeGreaterThanOrEqual(0);
    expect(recommendation.capoFret).toBeLessThanOrEqual(7);
    expect((shapeIdx + recommendation.capoFret) % 12).toBe(targetIdx);
  });
});
