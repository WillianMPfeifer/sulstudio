import { useCallback, useEffect, useRef, useState } from 'react';
import type { MetronomeBeatEvent, TimeSignature } from '../../../audio/metronomeEngine';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import {
  AVAILABLE_TIME_SIGNATURES,
  METRONOME_MAX_BPM,
  METRONOME_MIN_BPM,
} from '../types/metronome.types';
import { registerTapTimestamp } from '../utils/tap-tempo';
import { BeatVisualizer } from './BeatVisualizer';

/**
 * Módulo 3: Metrônomo "Anti-Trava" agendado com precisão via audioContext.currentTime.
 * Inclui controles de BPM, Tap Tempo, fórmulas de compasso e modo Teste de Fogo.
 * @returns Painel interativo do metrônomo.
 */
export function MetronomePanel() {
  const { ensureAudioOutput, getMetronome } = useAudioStudio();

  const [bpm, setBpm] = useState(92);
  const [timeSignature, setTimeSignature] = useState<TimeSignature>('4/4');
  const [antiFreezeEnabled, setAntiFreezeEnabled] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [isRunning, setIsRunning] = useState(false);
  const [lastBeat, setLastBeat] = useState<MetronomeBeatEvent | null>(null);
  const [tapCount, setTapCount] = useState(0);

  const tapHistoryRef = useRef<number[]>([]);

  useEffect(() => {
    const metronome = getMetronome();
    metronome.setBeatListener((event) => {
      setLastBeat(event);
    });

    return () => {
      metronome.setBeatListener(null);
    };
  }, [getMetronome]);

  const applyBpm = useCallback(
    (nextBpm: number) => {
      const clamped = Math.max(METRONOME_MIN_BPM, Math.min(METRONOME_MAX_BPM, Math.round(nextBpm)));
      setBpm(clamped);
      getMetronome().updateConfig({ bpm: clamped });
    },
    [getMetronome]
  );

  const handleTimeSignatureChange = useCallback(
    (nextSignature: TimeSignature) => {
      setTimeSignature(nextSignature);
      setLastBeat(null);
      getMetronome().updateConfig({ timeSignature: nextSignature });
    },
    [getMetronome]
  );

  const handleToggleAntiFreeze = useCallback(() => {
    setAntiFreezeEnabled((prev) => {
      const next = !prev;
      getMetronome().updateConfig({ antiFreezeEnabled: next });
      return next;
    });
  }, [getMetronome]);

  const handleVolumeChange = useCallback(
    (nextVolume: number) => {
      setVolume(nextVolume);
      getMetronome().updateConfig({ volume: nextVolume });
    },
    [getMetronome]
  );

  const handleTogglePlayback = useCallback(async () => {
    const metronome = getMetronome();
    if (metronome.getIsRunning()) {
      metronome.stop();
      setIsRunning(false);
      setLastBeat(null);
      return;
    }

    const ready = await ensureAudioOutput();
    if (!ready) {
      return;
    }

    metronome.updateConfig({ bpm, timeSignature, antiFreezeEnabled, volume });
    metronome.start();
    setIsRunning(true);
  }, [
    antiFreezeEnabled,
    bpm,
    ensureAudioOutput,
    getMetronome,
    timeSignature,
    volume,
  ]);

  const handleTapTempo = useCallback(() => {
    const result = registerTapTimestamp(tapHistoryRef.current, performance.now());
    tapHistoryRef.current = result.timestamps;
    setTapCount(result.timestamps.length);

    if (result.bpm !== null) {
      applyBpm(result.bpm);
    }
  }, [applyBpm]);

  return (
    <section className="module" aria-labelledby="titulo-metronomo">
      <div className="module__head">
        <div>
          <h2 id="titulo-metronomo">Metrônomo anti-trava</h2>
          <p className="module__desc">
            Marca o tempo pelo relógio de áudio do navegador, sem atrasar, de 50 a 180 BPM. O
            teste de fogo cala 1 compasso a cada 4 para você treinar segurar o pulso sozinho.
          </p>
        </div>

        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void handleTogglePlayback()}
        >
          {isRunning ? 'Parar o metrônomo' : 'Tocar o metrônomo'}
        </button>
      </div>

      <div className="well">
        <div className="bpm-display" aria-live="polite">
          <span className="bpm-number">{bpm}</span>
          <span className="label">BPM</span>
        </div>

        <div className="btn-row bpm-steps">
          <button type="button" className="btn btn--icon mono" aria-label="Diminuir 5 BPM" onClick={() => applyBpm(bpm - 5)}>
            -5
          </button>
          <button type="button" className="btn btn--icon mono" aria-label="Diminuir 1 BPM" onClick={() => applyBpm(bpm - 1)}>
            -1
          </button>
          <button type="button" className="btn bpm-steps__tap" onClick={handleTapTempo}>
            Bater o tempo{tapCount > 1 ? ` (${tapCount})` : ''}
          </button>
          <button type="button" className="btn btn--icon mono" aria-label="Aumentar 1 BPM" onClick={() => applyBpm(bpm + 1)}>
            +1
          </button>
          <button type="button" className="btn btn--icon mono" aria-label="Aumentar 5 BPM" onClick={() => applyBpm(bpm + 5)}>
            +5
          </button>
        </div>

        <label className="bpm-slider">
          <span className="label">Andamento</span>
          <input
            type="range"
            className="range"
            min={METRONOME_MIN_BPM}
            max={METRONOME_MAX_BPM}
            step={1}
            value={bpm}
            onChange={(e) => applyBpm(Number(e.target.value))}
          />
          <span className="bpm-slider__scale mono" aria-hidden="true">
            <span>50</span>
            <span>115</span>
            <span>180</span>
          </span>
        </label>

        <BeatVisualizer
          timeSignature={timeSignature}
          antiFreezeEnabled={antiFreezeEnabled}
          isRunning={isRunning}
          lastBeat={lastBeat}
        />
      </div>

      <div className="metronome-options">
        <div className="field-row" role="group" aria-labelledby="rotulo-compasso">
          <span id="rotulo-compasso" className="label">
            Compasso
          </span>
          <div className="choice">
            {AVAILABLE_TIME_SIGNATURES.map((sig) => (
              <button
                key={sig}
                type="button"
                className="choice__item mono"
                aria-pressed={timeSignature === sig}
                onClick={() => handleTimeSignatureChange(sig)}
              >
                {sig}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="switch"
          role="switch"
          aria-checked={antiFreezeEnabled}
          onClick={handleToggleAntiFreeze}
        >
          <span className="switch__track" aria-hidden="true">
            <span className="switch__knob" />
          </span>
          <span>Teste de fogo: 3 compassos com som, 1 mudo</span>
        </button>

        <label className="volume">
          <span className="label">Volume</span>
          <input
            type="range"
            className="range"
            min={0.1}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
          />
        </label>
      </div>
    </section>
  );
}
