import {
  getBeatsPerBar,
  type MetronomeBeatEvent,
  type TimeSignature,
} from '../../../audio/metronomeEngine';

interface BeatVisualizerProps {
  timeSignature: TimeSignature;
  antiFreezeEnabled: boolean;
  isRunning: boolean;
  lastBeat: MetronomeBeatEvent | null;
}

const CYCLE_BARS = [0, 1, 2, 3] as const;

/**
 * Exibe os LEDs dos tempos do compasso e o indicador visual de 4 compassos
 * do modo Teste de Fogo (3 compassos com som + 1 compasso mudo).
 * @param props Estado atual do compasso, batida e modo Anti-Trava.
 * @returns Painel visual de batidas e ciclo de compassos.
 */
export function BeatVisualizer({
  timeSignature,
  antiFreezeEnabled,
  isRunning,
  lastBeat,
}: BeatVisualizerProps) {
  const beatsPerBar = getBeatsPerBar(timeSignature);
  const activeBeatIndex = isRunning && lastBeat ? lastBeat.beatIndex : -1;
  const activeBarInCycle = isRunning && lastBeat ? lastBeat.barInCycle : -1;
  const isCurrentlyMuted = Boolean(isRunning && lastBeat?.isMutedBar);

  return (
    <>
      <div className="beats" role="img" aria-label={`Tempos do compasso ${timeSignature}`}>
        {Array.from({ length: beatsPerBar }, (_, index) => {
          const isOn = index === activeBeatIndex;
          return (
            <div
              key={index}
              className="beat"
              data-on={isOn}
              data-accent={isOn && index === 0 && !isCurrentlyMuted}
              data-silent={isOn && isCurrentlyMuted}
            >
              {index + 1}
            </div>
          );
        })}
      </div>

      {antiFreezeEnabled && (
        <div className="octave">
          <div className="cycle__head">
            <span className="muted">Ciclo do teste de fogo</span>
            <span className="cycle__state" data-silent={isCurrentlyMuted}>
              {isRunning
                ? isCurrentlyMuted
                  ? 'Compasso mudo: segure o pulso'
                  : 'Compasso com som'
                : 'Parado'}
            </span>
          </div>

          <div className="cycle-bars">
            {CYCLE_BARS.map((barIdx) => {
              const isSilentBar = barIdx === 3;
              return (
                <div
                  key={barIdx}
                  className="cycle-bar"
                  data-current={barIdx === activeBarInCycle}
                  data-silent={isSilentBar}
                >
                  {isSilentBar ? 'Compasso 4 · mudo' : `Compasso ${barIdx + 1} · som`}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
