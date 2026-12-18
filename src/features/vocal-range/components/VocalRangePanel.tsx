import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import { convertFrequencyToMidi } from '../../../shared/utils/music-theory';
import { analyzeVocalRange } from '../services/vocal-range-analyzer';
import type {
  VocalRangeAnalysis,
  VocalWizardPhase,
} from '../types/vocal-range.types';
import { GuitarKeyAdvisor } from './GuitarKeyAdvisor';

const PHASE_DURATION_MS = 6000;
const TOTAL_DURATION_MS = PHASE_DURATION_MS * 2;
const MIN_CLARITY_FOR_SAMPLE = 0.78;

/**
 * Módulo 2: Mapeador guiado de 12 segundos ("Descobrir Minha Região Vocal")
 * com análise estatística de extensão, classificação prática e sugestões para violão.
 * @returns Painel do mapeador vocal.
 */
export function VocalRangePanel() {
  const { isMicReady, subscribePitch, activateAudioAndMic } = useAudioStudio();

  const [phase, setPhase] = useState<VocalWizardPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveNoteLabel, setLiveNoteLabel] = useState<string>('--');
  const [analysis, setAnalysis] = useState<VocalRangeAnalysis | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const phaseRef = useRef<VocalWizardPhase>('idle');
  const lowSamplesRef = useRef<number[]>([]);
  const highSamplesRef = useRef<number[]>([]);

  const stopWizard = useCallback(() => {
    phaseRef.current = 'idle';
    setPhase('idle');
    setElapsedMs(0);
    setLiveNoteLabel('--');
  }, []);

  const startWizard = useCallback(async () => {
    setErrorMessage(null);
    if (!isMicReady) {
      await activateAudioAndMic();
      return;
    }

    lowSamplesRef.current = [];
    highSamplesRef.current = [];
    setAnalysis(null);
    setElapsedMs(0);
    phaseRef.current = 'low';
    setPhase('low');
  }, [isMicReady, activateAudioAndMic]);

  // Coleta amostras de pitch com alta clareza durante as fases ativa grave e aguda
  useEffect(() => {
    if (!isMicReady || (phase !== 'low' && phase !== 'high')) {
      return undefined;
    }

    return subscribePitch((sample) => {
      if (sample.frequency === null || sample.clarity < MIN_CLARITY_FOR_SAMPLE) {
        return;
      }

      const midi = convertFrequencyToMidi(sample.frequency);
      if (sample.note) {
        setLiveNoteLabel(`${sample.note.fullName} (${sample.frequency.toFixed(0)} Hz)`);
      }

      if (phaseRef.current === 'low') {
        lowSamplesRef.current.push(midi);
      } else if (phaseRef.current === 'high') {
        highSamplesRef.current.push(midi);
      }
    });
  }, [isMicReady, phase, subscribePitch]);

  // Temporizador de 12 segundos (6s grave + 6s agudo)
  useEffect(() => {
    if (phase !== 'low' && phase !== 'high') {
      return undefined;
    }

    const startedAt = performance.now();
    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      setElapsedMs(Math.min(TOTAL_DURATION_MS, elapsed));

      if (elapsed >= PHASE_DURATION_MS && phaseRef.current === 'low') {
        phaseRef.current = 'high';
        setPhase('high');
      }

      if (elapsed >= TOTAL_DURATION_MS) {
        window.clearInterval(intervalId);
        const computed = analyzeVocalRange(
          lowSamplesRef.current,
          highSamplesRef.current
        );

        if (!computed) {
          phaseRef.current = 'idle';
          setPhase('idle');
          setErrorMessage(
            'O microfone não captou notas firmes o bastante para medir sua extensão. Sustente cada nota por 2 a 3 segundos e tente de novo.'
          );
          return;
        }

        phaseRef.current = 'result';
        setPhase('result');
        setAnalysis(computed);
      }
    }, 80);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase]);

  const secondsLeftInPhase =
    phase === 'low'
      ? Math.max(0, Math.ceil((PHASE_DURATION_MS - elapsedMs) / 1000))
      : phase === 'high'
        ? Math.max(0, Math.ceil((TOTAL_DURATION_MS - elapsedMs) / 1000))
        : 0;

  const progressPercent = Math.min(100, (elapsedMs / TOTAL_DURATION_MS) * 100);
  const isRunning = phase === 'low' || phase === 'high';

  return (
    <section className="module" aria-labelledby="titulo-extensao">
      <div className="module__head">
        <div>
          <h2 id="titulo-extensao">Extensão vocal e tom para o violão</h2>
          <p className="module__desc">
            Em 12 segundos o teste mede a nota mais grave e a mais aguda que você sustenta, e
            sugere tons e capotraste para tocar no violão.
          </p>
        </div>

        {!isRunning ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void startWizard()}
          >
            {analysis ? 'Refazer o teste' : 'Começar o teste'}
          </button>
        ) : (
          <button type="button" className="btn" onClick={stopWizard}>
            Cancelar o teste
          </button>
        )}
      </div>

      {!isMicReady && (
        <div className="notice">
          <span className="notice__text">
            O teste usa o microfone. Ao começar, o navegador pede permissão.
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="notice notice--error" role="alert">
          <span className="notice__text">{errorMessage}</span>
        </div>
      )}

      <div className="steps">
        <div className="tile step" data-active={phase === 'low'}>
          <span className="label">Passo 1 · 6 segundos</span>
          <h3>Desça até o grave mais firme</h3>
          <p>
            Comece numa nota confortável (“aaa” ou “hum”) e desça devagar até a nota mais grave
            que você sustenta sem falhar.
          </p>
        </div>

        <div className="tile step" data-active={phase === 'high'}>
          <span className="label">Passo 2 · 6 segundos</span>
          <h3>Suba até o agudo confortável</h3>
          <p>
            Agora suba devagar até a nota mais aguda que você canta com leveza, sem apertar a
            garganta.
          </p>
        </div>
      </div>

      {isRunning && (
        <div className="well" aria-live="polite">
          <div className="run-status">
            <span>
              {phase === 'low'
                ? 'Passo 1 de 2: cante descendo até o grave mais firme'
                : 'Passo 2 de 2: cante subindo até o agudo confortável'}
            </span>
            <span className="countdown mono" aria-label={`${secondsLeftInPhase} segundos`}>
              {secondsLeftInPhase} s
            </span>
          </div>

          <div className="progress" aria-hidden="true">
            <div
              className="progress__fill"
              style={{ transform: `scaleX(${progressPercent / 100})` }}
            />
          </div>

          <p className="mono">
            <span className="muted">Nota agora: </span>
            {liveNoteLabel}
          </p>
        </div>
      )}

      {analysis && (
        <>
          <div className="stats">
            <div className="tile">
              <span className="label">Extensão registrada</span>
              <span className="stat__value">
                {analysis.lowestNote.fullName} a {analysis.highestNote.fullName}
              </span>
              <span className="stat__note">
                {analysis.lowestNote.labelPt} a {analysis.highestNote.labelPt},{' '}
                {analysis.spanSemitones} semitons
              </span>
            </div>

            <div className="tile">
              <span className="label">Centro confortável</span>
              <span className="stat__value">{analysis.comfortableCenterNote.fullName}</span>
              <span className="stat__note">
                {analysis.comfortableCenterNote.labelPt},{' '}
                {analysis.comfortableCenterNote.frequency.toFixed(0)} Hz
              </span>
            </div>

            <div className="tile">
              <span className="label">Classificação aproximada</span>
              <span className="stat__value">{analysis.classification.name}</span>
              <span className="stat__note">{analysis.classification.description}</span>
            </div>
          </div>

          <p className="label">{analysis.classification.disclaimer}</p>

          <GuitarKeyAdvisor suggestedKeys={analysis.suggestedKeys} />
        </>
      )}
    </section>
  );
}
