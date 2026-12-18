import { useEffect, useRef, useState } from 'react';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import { CentsMeter } from './CentsMeter';
import { PitchHistoryCanvas } from './PitchHistoryCanvas';
import { getTuningZone, type TunerDisplayState } from '../types/tuner.types';

const UI_THROTTLE_MS = 45;
const HOLD_LAST_NOTE_MS = 350;

interface TunerPanelProps {
  isActive: boolean;
}

/**
 * Módulo 1: Monitor de Afinação Vocal & Violão em tempo real.
 * Exibe nota musical em destaque, frequência exata, medidor de cents e gráfico rolante de 8s.
 * @param props Indica se a aba do afinador está visível.
 * @returns Painel completo do afinador.
 */
export function TunerPanel({ isActive }: TunerPanelProps) {
  const { isMicReady, rmsThreshold, setRmsThreshold, subscribePitch } = useAudioStudio();

  const [display, setDisplay] = useState<TunerDisplayState>({
    note: null,
    smoothedCents: 0,
    clarity: 0,
  });

  const smoothedCentsRef = useRef(0);
  const lastValidNoteTimeRef = useRef(0);
  const lastUiRenderRef = useRef(0);

  useEffect(() => {
    if (!isMicReady) {
      setDisplay({ note: null, smoothedCents: 0, clarity: 0 });
      return undefined;
    }

    return subscribePitch((sample) => {
      const now = sample.timestamp;

      if (sample.note) {
        lastValidNoteTimeRef.current = now;
        // Suavização exponencial mantém o ponteiro estável sem perder resposta rápida
        smoothedCentsRef.current =
          smoothedCentsRef.current * 0.65 + sample.note.cents * 0.35;
      }

      if (now - lastUiRenderRef.current < UI_THROTTLE_MS) {
        return;
      }
      lastUiRenderRef.current = now;

      if (sample.note) {
        setDisplay({
          note: sample.note,
          smoothedCents: smoothedCentsRef.current,
          clarity: sample.clarity,
        });
      } else if (now - lastValidNoteTimeRef.current > HOLD_LAST_NOTE_MS) {
        setDisplay({ note: null, smoothedCents: 0, clarity: 0 });
      }
    });
  }, [isMicReady, subscribePitch]);

  const activeZone = getTuningZone(display.note ? display.smoothedCents : null);

  return (
    <section className="module" aria-labelledby="titulo-afinador">
      <div className="module__head">
        <div>
          <h2 id="titulo-afinador">Afinador de voz e violão</h2>
          <p className="module__desc">
            Cante ou toque uma nota. O afinador mostra qual é, a frequência e quantos cents ela
            está acima ou abaixo. Lê de 65 a 1000 Hz (C2 a B5).
          </p>
        </div>

        <label className="tile gate">
          <span className="gate__row">
            <span className="label">Filtro de ruído</span>
            <span className="label mono">{(rmsThreshold * 100).toFixed(1)}%</span>
          </span>
          <input
            type="range"
            className="range"
            min={0.005}
            max={0.06}
            step={0.002}
            value={rmsThreshold}
            onChange={(e) => setRmsThreshold(Number(e.target.value))}
          />
        </label>
      </div>

      {!isMicReady && (
        <div className="notice">
          <span className="notice__text">
            Ligue o microfone no botão do topo para o afinador ouvir sua voz ou seu violão.
          </span>
        </div>
      )}

      <div className="tuner-readout">
        <div className="tile note-display" aria-live="off">
          <div className="note-big" data-zone={activeZone}>
            {display.note ? display.note.fullName : '--'}
          </div>
          <div className="note-meta mono">
            <span>{display.note ? display.note.labelPt : 'Silêncio'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {display.note ? `${display.note.detectedFrequency.toFixed(1)} Hz` : '0,0 Hz'}
            </span>
          </div>
          <div className="label mono">
            {display.note
              ? `Alvo ${display.note.frequency.toFixed(1)} Hz · clareza ${Math.round(display.clarity * 100)}%`
              : 'Faixa: 65 a 1000 Hz'}
          </div>
        </div>

        <CentsMeter
          cents={display.note ? display.smoothedCents : null}
          isActive={isMicReady && display.note !== null}
        />
      </div>

      <div className="well">
        <div className="history__head">
          <h3>Afinação nos últimos 8 segundos</h3>
          <div className="legend" aria-label="Legenda das cores">
            <span className="legend__item">
              <span className="legend__swatch" style={{ background: 'var(--ok)' }} />
              até 10 cents
            </span>
            <span className="legend__item">
              <span className="legend__swatch" style={{ background: 'var(--warn)' }} />
              11 a 25 cents
            </span>
            <span className="legend__item">
              <span className="legend__swatch" style={{ background: 'var(--off)' }} />
              mais de 25 cents
            </span>
          </div>
        </div>
        <PitchHistoryCanvas isActive={isActive} />
      </div>
    </section>
  );
}
