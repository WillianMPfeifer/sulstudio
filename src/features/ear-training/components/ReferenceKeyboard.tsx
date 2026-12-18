import { useCallback, useMemo, useState } from 'react';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import {
  buildReferenceNotes,
  type NoteInfo,
} from '../../../shared/utils/music-theory';

/**
 * Teclado/pads do Diapasão Digital com notas da 3ª (C3–B3) e 4ª oitava (C4–G4),
 * reproduzidas com oscilador triangular filtrado e envelope ADSR suave.
 * @returns Componente de gerador de notas de referência.
 */
export function ReferenceKeyboard() {
  const { ensureAudioOutput, getSynth } = useAudioStudio();
  const [activeNoteName, setActiveNoteName] = useState<string | null>(null);

  const { thirdOctave, fourthOctave } = useMemo(() => buildReferenceNotes(), []);

  const handlePlayNote = useCallback(
    async (note: NoteInfo) => {
      const ready = await ensureAudioOutput();
      if (!ready) {
        return;
      }

      const synth = getSynth();
      synth.stopAll();
      synth.playNote({ frequency: note.frequency, durationSec: 1.0, volume: 0.3 });
      setActiveNoteName(note.fullName);

      window.setTimeout(() => {
        setActiveNoteName((current) => (current === note.fullName ? null : current));
      }, 950);
    },
    [ensureAudioOutput, getSynth]
  );

  const handleStopAll = useCallback(() => {
    getSynth().stopAll();
    setActiveNoteName(null);
  }, [getSynth]);

  const renderOctaveRow = (title: string, notes: NoteInfo[]) => (
    <div className="octave" role="group" aria-label={title}>
      <span className="label">{title}</span>
      <div className="pads">
        {notes.map((note) => (
          <button
            key={note.fullName}
            type="button"
            className="pad"
            data-accidental={note.noteName.includes('#')}
            data-playing={activeNoteName === note.fullName}
            onClick={() => void handlePlayNote(note)}
            aria-label={`Tocar ${note.fullName} (${note.labelPt})`}
          >
            <span className="pad__name">{note.fullName}</span>
            <span className="pad__pt">{note.labelPt}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="well">
      <div className="well__head">
        <div>
          <h3>Notas de referência</h3>
          <p>Onda triangular filtrada, com início e fim suaves para não estalar.</p>
        </div>

        <button type="button" className="btn btn--sm" onClick={handleStopAll}>
          Parar o som
        </button>
      </div>

      {renderOctaveRow('3ª oitava, C3 a B3', thirdOctave)}
      {renderOctaveRow('4ª oitava, C4 a G4', fourthOctave)}
    </div>
  );
}
