import { useAudioStudio } from '../context/AudioStudioContext';
import { useGrade } from '../hooks/useGrade';

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

/**
 * Barra superior fixa: marca, estado do áudio, medidor de entrada, troca de tema e o botão
 * que liga ou desliga o microfone (a ação principal do app).
 * @returns Elemento header com o controle global de áudio.
 */
export function AudioHeader() {
  const {
    isAudioReady,
    isMicReady,
    isActivating,
    micError,
    inputLevel,
    activateAudioAndMic,
    stopMicrophone,
  } = useAudioStudio();
  const { grade, toggleGrade } = useGrade();

  const statusLabel = isMicReady
    ? 'Microfone ligado'
    : isAudioReady
      ? 'Só saída de som'
      : 'Microfone desligado';

  const statusState = isMicReady ? 'live' : isAudioReady ? 'out' : 'idle';
  const nextGradeLabel = grade === 'night' ? 'Usar tema claro' : 'Usar tema escuro';

  return (
    <header className="app-bar">
      <div className="wrap app-bar__inner">
        <a className="skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          <h1 className="brand__name enter-mask">
            <span>Estúdio Voz &amp; Violão</span>
          </h1>
        </div>

        <div className="app-bar__controls">
          <span className="status" role="status" aria-live="polite">
            <span className="status__dot" data-state={statusState} aria-hidden="true" />
            <span className="status__text">{statusLabel}</span>
          </span>

          {isMicReady && (
            <span className="vu" aria-hidden="true">
              <span className="label">Entrada</span>
              <span className="vu__track">
                <span
                  className="vu__fill"
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, inputLevel))})` }}
                />
              </span>
            </span>
          )}

          <button
            type="button"
            className="btn btn--icon"
            onClick={toggleGrade}
            aria-label={nextGradeLabel}
            title={nextGradeLabel}
          >
            {grade === 'night' ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
              </svg>
            )}
          </button>

          {!isMicReady ? (
            <button
              type="button"
              className="btn btn--primary mic-btn"
              onClick={() => void activateAudioAndMic()}
              disabled={isActivating}
              aria-label={isActivating ? 'Ligando o microfone' : 'Ligar microfone'}
            >
              <MicIcon />
              <span className="mic-btn__long">{isActivating ? 'Ligando…' : 'Ligar microfone'}</span>
              <span className="mic-btn__short">{isActivating ? 'Ligando…' : 'Ligar'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn mic-btn"
              onClick={stopMicrophone}
              aria-label="Desligar microfone"
            >
              <MicIcon />
              <span className="mic-btn__long">Desligar microfone</span>
              <span className="mic-btn__short">Desligar</span>
            </button>
          )}
        </div>
      </div>

      {micError && (
        <div className="wrap app-bar__alert">
          <div className="notice notice--error" role="alert">
            <span className="notice__text">{micError.message}</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => void activateAudioAndMic()}
            >
              Tentar de novo
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
