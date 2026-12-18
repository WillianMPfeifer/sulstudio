import { getTuningZone } from '../types/tuner.types';

interface CentsMeterProps {
  cents: number | null;
  isActive: boolean;
}

function getTuningFeedbackLabel(cents: number | null): string {
  if (cents === null) {
    return 'Esperando o som da voz ou do violão';
  }

  const abs = Math.abs(cents);
  if (abs <= 10) {
    return 'Afinado (até 10 cents de diferença)';
  }
  if (cents < 0) {
    return abs <= 25 ? 'Um pouco grave: suba um pouco' : 'Grave: suba a afinação';
  }
  return abs <= 25 ? 'Um pouco agudo: desça um pouco' : 'Agudo: desça a afinação';
}

/**
 * Medidor horizontal de desvio em cents (-50 a +50) com a zona afinada no centro (±10 cents).
 * O ponteiro anda por transform, sem recalcular o layout a cada leitura.
 * @param props Valor de cents atual e estado de sinal ativo.
 * @returns Componente visual do medidor de cents.
 */
export function CentsMeter({ cents, isActive }: CentsMeterProps) {
  const effectiveCents = isActive ? cents : null;
  const clampedCents = effectiveCents === null ? 0 : Math.max(-50, Math.min(50, effectiveCents));
  const zone = getTuningZone(effectiveCents);
  const formattedCents =
    effectiveCents === null
      ? '--'
      : `${effectiveCents > 0 ? '+' : ''}${Math.round(effectiveCents)} cents`;

  return (
    <div className="tile cents">
      <div className="cents__scale mono" aria-hidden="true">
        <span>-50</span>
        <span>-25</span>
        <span>-10</span>
        <span>0</span>
        <span>+10</span>
        <span>+25</span>
        <span>+50</span>
      </div>

      <div
        className="cents__bar"
        role="meter"
        aria-label="Desvio de afinação em cents"
        aria-valuemin={-50}
        aria-valuemax={50}
        aria-valuenow={Math.round(effectiveCents ?? 0)}
        aria-valuetext={formattedCents === '--' ? 'Sem som' : formattedCents}
      >
        <div className="cents__zone" />
        <div className="cents__center" />
        <div
          className="cents__rail"
          style={{ transform: `translateX(${clampedCents}%)` }}
        >
          <div className="cents__needle" data-zone={zone} />
        </div>
      </div>

      <div className="cents__status">
        <span data-zone={zone}>{getTuningFeedbackLabel(effectiveCents)}</span>
        <span className="mono muted">{formattedCents}</span>
      </div>
    </div>
  );
}
