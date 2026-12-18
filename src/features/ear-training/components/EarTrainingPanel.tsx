import { IntervalChallenge } from './IntervalChallenge';
import { ReferenceKeyboard } from './ReferenceKeyboard';

interface EarTrainingPanelProps {
  isActive: boolean;
}

/**
 * Módulo 4: Diapasão Digital & Treino de Ouvido (Percepção Musical).
 * @param props Estado de visibilidade da aba para controle da validação vocal.
 * @returns Painel completo do módulo 4.
 */
export function EarTrainingPanel({ isActive }: EarTrainingPanelProps) {
  return (
    <section className="module" aria-labelledby="titulo-ouvido">
      <div className="module__head">
        <div>
          <h2 id="titulo-ouvido">Diapasão e treino de ouvido</h2>
          <p className="module__desc">
            Toque notas de referência de C3 a G4 e treine reconhecer intervalos, respondendo com
            um clique ou cantando a nota.
          </p>
        </div>
      </div>

      <ReferenceKeyboard />
      <IntervalChallenge isActive={isActive} />
    </section>
  );
}
