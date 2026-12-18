import { useMemo, useState } from 'react';
import {
  NOTE_NAMES,
  NOTE_NAMES_PT,
  type NoteName,
} from '../../../shared/utils/music-theory';
import { calculateCapoRecommendation } from '../services/vocal-range-analyzer';
import type { GuitarKeySuggestion } from '../types/vocal-range.types';

interface GuitarKeyAdvisorProps {
  suggestedKeys: GuitarKeySuggestion[];
}

/**
 * Exibe os campos harmônicos recomendados para violão e uma calculadora prática
 * de capotraste caso a música original esteja aguda demais para a voz do usuário.
 * @param props Lista de tonalidades recomendadas pela análise vocal.
 * @returns Bloco interativo de sugestões de violão e capotraste.
 */
export function GuitarKeyAdvisor({ suggestedKeys }: GuitarKeyAdvisorProps) {
  const [originalKey, setOriginalKey] = useState<NoteName>('C');

  const preferredRoots = useMemo(
    () => suggestedKeys.map((item) => item.rootNote),
    [suggestedKeys]
  );

  const capoAdvice = useMemo(
    () => calculateCapoRecommendation(originalKey, preferredRoots),
    [originalKey, preferredRoots]
  );

  return (
    <>
      <div className="well">
        <div className="well__head">
          <div>
            <h3>Tons recomendados no violão</h3>
            <p>Campos harmônicos que cabem na sua extensão, com os acordes de cada um.</p>
          </div>
          <div className="chips" aria-hidden="true">
            {suggestedKeys.map((suggestion) => (
              <span key={suggestion.keyName} className="chip">
                {suggestion.keyName}
              </span>
            ))}
          </div>
        </div>

        <div className="key-grid">
          {suggestedKeys.map((suggestion) => (
            <div key={suggestion.keyName} className="tile">
              <h4 className="tile__title">{suggestion.keyName}</h4>
              <span className="key-card__chords mono">{suggestion.chords.join(' · ')}</span>
              <p className="key-card__reason">{suggestion.reason}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="well">
        <div className="well__head">
          <div>
            <h3>Capotraste para músicas agudas demais</h3>
            <p>Escolha o tom original da música para ver onde pôr o capotraste.</p>
          </div>

          <label className="field-row">
            <span className="label">Tom original</span>
            <select
              className="select"
              value={originalKey}
              onChange={(e) => setOriginalKey(e.target.value as NoteName)}
            >
              {NOTE_NAMES.map((note) => (
                <option key={note} value={note}>
                  {NOTE_NAMES_PT[note]} ({note})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="tile capo-result" aria-live="polite">
          <div className="capo-result__head">
            <span>
              {capoAdvice.capoFret === 0
                ? `Sem capotraste, formato de ${capoAdvice.guitarShapeKey}`
                : `Capotraste na ${capoAdvice.capoFret}ª casa, formato de ${capoAdvice.guitarShapeKey}`}
            </span>
            <span className="mono">
              Soa em {NOTE_NAMES_PT[capoAdvice.targetSoundingKey]} ({capoAdvice.targetSoundingKey})
            </span>
          </div>
          <p>{capoAdvice.summary}</p>
        </div>
      </div>
    </>
  );
}
