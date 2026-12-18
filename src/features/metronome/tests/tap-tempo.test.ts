import { describe, expect, it } from 'vitest';
import { getBeatsPerBar } from '../../../audio/metronomeEngine';
import { registerTapTimestamp } from '../utils/tap-tempo';

describe('metronome tap-tempo e fórmulas de compasso', () => {
  it('calcula 120 BPM para intervalos constantes de 500ms', () => {
    let state = registerTapTimestamp([], 1000);
    expect(state.bpm).toBeNull();

    state = registerTapTimestamp(state.timestamps, 1500);
    expect(state.bpm).toBe(120);

    state = registerTapTimestamp(state.timestamps, 2000);
    expect(state.bpm).toBe(120);
  });

  it('reinicia a contagem após pausa longa maior que 2.2 segundos', () => {
    const first = registerTapTimestamp([1000, 1500], 5000);
    expect(first.timestamps).toEqual([5000]);
    expect(first.bpm).toBeNull();
  });

  it('limita o BPM calculado à faixa permitida de 50 a 180', () => {
    const tooFast = registerTapTimestamp([1000], 1150); // 400 BPM bruto
    expect(tooFast.bpm).toBe(180);

    const tooSlow = registerTapTimestamp([1000], 2500); // 40 BPM bruto
    expect(tooSlow.bpm).toBe(50);
  });

  it('retorna quantidade correta de tempos por compasso', () => {
    expect(getBeatsPerBar('4/4')).toBe(4);
    expect(getBeatsPerBar('3/4')).toBe(3);
    expect(getBeatsPerBar('6/8')).toBe(6);
  });
});
