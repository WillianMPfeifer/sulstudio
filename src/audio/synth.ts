export interface SynthNoteOptions {
  frequency: number;
  durationSec?: number;
  volume?: number;
  startTimeOffsetSec?: number;
}

interface ActiveVoice {
  oscillator: OscillatorNode;
  gainNode: GainNode;
}

const ATTACK_SEC = 0.025;
const DECAY_SEC = 0.12;
const SUSTAIN_LEVEL = 0.65;
const RELEASE_SEC = 0.2;
const MIN_GAIN = 0.0001;

/**
 * Sintetizador de notas de referência para diapasão e treino de ouvido.
 * Usa onda triangular + filtro passa-baixa + envelope ADSR suave para soar quente e sem estalos.
 */
export class StudioSynth {
  private readonly getAudioContext: () => AudioContext | null;
  private activeVoices: Set<ActiveVoice> = new Set();

  constructor(getAudioContext: () => AudioContext | null) {
    this.getAudioContext = getAudioContext;
  }

  /**
   * Toca uma nota musical suave no AudioContext ativo.
   * @param options Frequência em Hz, duração, volume e deslocamento inicial opcionais.
   * @throws Error se o AudioContext ainda não estiver inicializado.
   */
  public playNote(options: SynthNoteOptions): void {
    const context = this.getAudioContext();
    if (!context) {
      throw new Error('AudioContext não inicializado. Ative o áudio para tocar notas de referência.');
    }

    const durationSec = Math.max(0.15, options.durationSec ?? 0.9);
    const volume = Math.max(0.05, Math.min(0.6, options.volume ?? 0.28));
    const startTime = context.currentTime + Math.max(0, options.startTimeOffsetSec ?? 0);

    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gainNode = context.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(options.frequency, startTime);

    // Filtro passa-baixa suaviza harmônicos ímpares da onda triangular
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2600, options.frequency * 3.2), startTime);
    filter.Q.setValueAtTime(0.7, startTime);

    const attackEnd = startTime + ATTACK_SEC;
    const decayEnd = Math.min(startTime + durationSec, attackEnd + DECAY_SEC);
    const releaseStart = startTime + durationSec;
    const releaseEnd = releaseStart + RELEASE_SEC;

    gainNode.gain.setValueAtTime(MIN_GAIN, startTime);
    gainNode.gain.linearRampToValueAtTime(volume, attackEnd);
    gainNode.gain.linearRampToValueAtTime(volume * SUSTAIN_LEVEL, decayEnd);
    gainNode.gain.setValueAtTime(volume * SUSTAIN_LEVEL, releaseStart);
    gainNode.gain.exponentialRampToValueAtTime(MIN_GAIN, releaseEnd);

    oscillator.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(context.destination);

    const voice: ActiveVoice = { oscillator, gainNode };
    this.activeVoices.add(voice);

    oscillator.onended = () => {
      oscillator.disconnect();
      filter.disconnect();
      gainNode.disconnect();
      this.activeVoices.delete(voice);
    };

    oscillator.start(startTime);
    oscillator.stop(releaseEnd + 0.02);
  }

  /**
   * Agenda uma sequência de notas sincronizadas no relógio do AudioContext.
   * @param notes Lista de notas com seus respectivos tempos e durações.
   */
  public playSequence(notes: SynthNoteOptions[]): void {
    this.stopAll();
    for (const note of notes) {
      this.playNote(note);
    }
  }

  /**
   * Interrompe todas as notas em reprodução com fade-out rápido para evitar cliques.
   */
  public stopAll(): void {
    const context = this.getAudioContext();
    if (!context) {
      this.activeVoices.clear();
      return;
    }

    const now = context.currentTime;
    for (const voice of this.activeVoices) {
      try {
        voice.gainNode.gain.cancelScheduledValues(now);
        voice.gainNode.gain.setValueAtTime(
          Math.max(MIN_GAIN, voice.gainNode.gain.value),
          now
        );
        voice.gainNode.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.03);
        voice.oscillator.stop(now + 0.035);
      } catch (err: unknown) {
        // Oscilador já finalizado naturalmente antes do stop manual
        console.debug('Voz sintetizada já encerrada:', err);
      }
    }
    this.activeVoices.clear();
  }
}
