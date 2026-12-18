import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import type { NoteInfo } from '../../../shared/utils/music-theory';
import {
  createEarChallengeRound,
  validateSungPitchMatch,
} from '../services/ear-training-engine';
import type {
  AnswerMethod,
  ChallengeScore,
  ChallengeStatus,
  EarChallengeRound,
  ReferenceRootOption,
} from '../types/ear-training.types';

interface IntervalChallengeProps {
  isActive: boolean;
}

const REQUIRED_HOLD_MS = 380;

/**
 * Mini-desafio "Adivinhe o Intervalo / Nota": toca referência (C3 ou G3) + nota
 * aleatória da escala maior e aceita resposta clicando na nota ou cantando no microfone.
 * @param props Indica se a aba está visível para ativar a escuta vocal apenas quando em foco.
 * @returns Painel interativo do desafio auditivo.
 */
export function IntervalChallenge({ isActive }: IntervalChallengeProps) {
  const { isMicReady, ensureAudioOutput, getSynth, subscribePitch, activateAudioAndMic } =
    useAudioStudio();

  const [referenceRoot, setReferenceRoot] = useState<ReferenceRootOption>('C3');
  const [round, setRound] = useState<EarChallengeRound | null>(null);
  const [status, setStatus] = useState<ChallengeStatus>('idle');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [vocalHoldProgress, setVocalHoldProgress] = useState(0);
  const [heardNoteLabel, setHeardNoteLabel] = useState<string>('--');
  const [score, setScore] = useState<ChallengeScore>({
    correct: 0,
    attempts: 0,
    streak: 0,
  });

  const holdStartRef = useRef<number | null>(null);

  const playRoundNotes = useCallback(
    async (targetRound: EarChallengeRound) => {
      const ready = await ensureAudioOutput();
      if (!ready) {
        return;
      }

      getSynth().playSequence([
        {
          frequency: targetRound.referenceNote.frequency,
          durationSec: 0.72,
          volume: 0.3,
          startTimeOffsetSec: 0.02,
        },
        {
          frequency: targetRound.targetNote.frequency,
          durationSec: 0.95,
          volume: 0.3,
          startTimeOffsetSec: 0.95,
        },
      ]);
    },
    [ensureAudioOutput, getSynth]
  );

  const startNewRound = useCallback(
    async (rootOverride?: ReferenceRootOption) => {
      const activeRoot = rootOverride ?? referenceRoot;
      const nextRound = createEarChallengeRound(activeRoot);
      holdStartRef.current = null;
      setVocalHoldProgress(0);
      setRound(nextRound);
      setStatus('awaiting');
      setFeedbackText(
        `Referência: ${nextRound.referenceNote.fullName} (${nextRound.referenceNote.labelPt}). Ouça a segunda nota e responda com um clique ou cantando.`
      );

      await playRoundNotes(nextRound);
    },
    [playRoundNotes, referenceRoot]
  );

  const completeCorrectAnswer = useCallback(
    (currentRound: EarChallengeRound, method: AnswerMethod) => {
      holdStartRef.current = null;
      setVocalHoldProgress(100);
      setStatus('correct');
      setScore((prev) => ({
        correct: prev.correct + 1,
        attempts: prev.attempts + 1,
        streak: prev.streak + 1,
      }));
      const prefix = method === 'voice' ? 'Acertou cantando.' : 'Acertou.';
      setFeedbackText(
        `${prefix} A nota era ${currentRound.targetNote.fullName} (${currentRound.targetNote.labelPt}), ${currentRound.intervalLabelPt} a partir de ${currentRound.referenceNote.fullName}.`
      );
    },
    []
  );

  const handleOptionClick = useCallback(
    (selectedNote: NoteInfo) => {
      if (!round || status !== 'awaiting') {
        return;
      }

      if (selectedNote.midi === round.targetNote.midi) {
        completeCorrectAnswer(round, 'click');
        return;
      }

      setStatus('wrong');
      setScore((prev) => ({
        correct: prev.correct,
        attempts: prev.attempts + 1,
        streak: 0,
      }));
      setFeedbackText(
        `Você escolheu ${selectedNote.fullName}. A nota era ${round.targetNote.fullName} (${round.targetNote.labelPt}, ${round.intervalLabelPt}). Ouça de novo para fixar o intervalo.`
      );
    },
    [completeCorrectAnswer, round, status]
  );

  // Validação vocal em tempo real usando o detector de pitch do Módulo 1
  useEffect(() => {
    if (!isActive || !isMicReady || !round || status !== 'awaiting') {
      holdStartRef.current = null;
      setVocalHoldProgress(0);
      return undefined;
    }

    return subscribePitch((sample) => {
      if (sample.frequency === null || !sample.note || sample.clarity < 0.78) {
        holdStartRef.current = null;
        setVocalHoldProgress(0);
        return;
      }

      setHeardNoteLabel(`${sample.note.fullName} (${sample.note.labelPt})`);

      const isMatch = validateSungPitchMatch(sample.frequency, round.targetNote.midi);
      if (!isMatch) {
        holdStartRef.current = null;
        setVocalHoldProgress(0);
        return;
      }

      if (holdStartRef.current === null) {
        holdStartRef.current = sample.timestamp;
      }

      const heldMs = sample.timestamp - holdStartRef.current;
      const progress = Math.min(100, Math.round((heldMs / REQUIRED_HOLD_MS) * 100));
      setVocalHoldProgress(progress);

      if (heldMs >= REQUIRED_HOLD_MS) {
        completeCorrectAnswer(round, 'voice');
      }
    });
  }, [completeCorrectAnswer, isActive, isMicReady, round, status, subscribePitch]);

  const noticeClass =
    status === 'correct' ? 'notice notice--ok' : status === 'wrong' ? 'notice notice--error' : 'notice';

  return (
    <div className="well">
      <div className="well__head">
        <div>
          <h3>Desafio de intervalos</h3>
          <p>
            O estúdio toca a nota de referência e depois uma nota da escala maior. Responda com um
            clique na nota ou cantando.
          </p>
        </div>

        <div className="score mono" aria-live="polite">
          <span className="chip">
            Acertos {score.correct} de {score.attempts}
          </span>
          <span className="chip">Sequência {score.streak}</span>
        </div>
      </div>

      <div className="challenge-controls">
        <div className="field-row" role="group" aria-labelledby="rotulo-referencia">
          <span id="rotulo-referencia" className="label">
            Nota de referência
          </span>
          <div className="choice">
            {(['C3', 'G3'] as ReferenceRootOption[]).map((root) => (
              <button
                key={root}
                type="button"
                className="choice__item"
                aria-pressed={referenceRoot === root}
                onClick={() => {
                  setReferenceRoot(root);
                  if (round) {
                    void startNewRound(root);
                  }
                }}
              >
                {root === 'C3' ? 'C3 (Dó3)' : 'G3 (Sol3)'}
              </button>
            ))}
          </div>
        </div>

        <div className="btn-row">
          {round && (
            <button type="button" className="btn" onClick={() => void playRoundNotes(round)}>
              Ouvir de novo
            </button>
          )}
          <button type="button" className="btn btn--primary" onClick={() => void startNewRound()}>
            {round ? 'Próxima rodada' : 'Começar o desafio'}
          </button>
        </div>
      </div>

      {round && (
        <>
          <div className={noticeClass} role="status">
            <span className="notice__text">{feedbackText}</span>
          </div>

          <div className="answers">
            {round.options.map((option) => {
              const isTargetRevealed =
                (status === 'correct' || status === 'wrong') &&
                option.midi === round.targetNote.midi;

              return (
                <button
                  key={option.fullName}
                  type="button"
                  className="btn answer"
                  data-correct={isTargetRevealed}
                  disabled={status !== 'awaiting'}
                  onClick={() => handleOptionClick(option)}
                >
                  <span className="mono">{option.fullName}</span>
                  <span className="answer__pt">{option.labelPt}</span>
                </button>
              );
            })}
          </div>

          <div className="tile voice-answer">
            <div className="voice-answer__head">
              <span>
                Resposta cantada: vale a nota exata ou a mesma nota em outra oitava.
              </span>
              {isMicReady ? (
                <span className="mono">Ouvindo {heardNoteLabel}</span>
              ) : (
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => void activateAudioAndMic()}
                >
                  Ligar microfone para cantar
                </button>
              )}
            </div>

            {isMicReady && status === 'awaiting' && (
              <div className="progress" aria-hidden="true">
                <div
                  className="progress__fill"
                  style={{ transform: `scaleX(${vocalHoldProgress / 100})` }}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
