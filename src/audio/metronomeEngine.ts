export type TimeSignature = '4/4' | '3/4' | '6/8';

export interface MetronomeConfig {
  bpm: number;
  timeSignature: TimeSignature;
  antiFreezeEnabled: boolean;
  volume: number;
}

export interface MetronomeBeatEvent {
  beatIndex: number;
  beatsPerBar: number;
  barInCycle: number;
  isMutedBar: boolean;
  isAccent: boolean;
  isSecondaryAccent: boolean;
}

export type MetronomeBeatListener = (event: MetronomeBeatEvent) => void;

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const ANTI_FREEZE_CYCLE_BARS = 4;
const MIN_BPM = 50;
const MAX_BPM = 180;

/**
 * Retorna a quantidade de tempos por compasso para a fórmula selecionada.
 * @param timeSignature Fórmula de compasso ("4/4", "3/4" ou "6/8").
 * @returns Número de tempos por compasso.
 */
export function getBeatsPerBar(timeSignature: TimeSignature): number {
  switch (timeSignature) {
    case '3/4':
      return 3;
    case '6/8':
      return 6;
    case '4/4':
    default:
      return 4;
  }
}

/**
 * Motor de metrônomo de alta precisão agendado diretamente no relógio interno
 * `audioContext.currentTime` (lookahead scheduler), com suporte ao modo Anti-Trava.
 */
export class MetronomeEngine {
  private readonly getAudioContext: () => AudioContext | null;
  private config: MetronomeConfig;
  private isRunning = false;
  private schedulerTimerId: number | null = null;
  private pendingVisualTimeouts: Set<number> = new Set();
  private nextNoteTime = 0;
  private currentBeatIndex = 0;
  private currentBarIndex = 0;
  private beatListener: MetronomeBeatListener | null = null;

  constructor(
    getAudioContext: () => AudioContext | null,
    initialConfig: MetronomeConfig
  ) {
    this.getAudioContext = getAudioContext;
    this.config = { ...initialConfig };
  }

  /**
   * Registra o callback disparado em sincronia visual com cada tempo agendado.
   * @param listener Função que recebe os metadados do tempo atual.
   */
  public setBeatListener(listener: MetronomeBeatListener | null): void {
    this.beatListener = listener;
  }

  /**
   * Atualiza BPM, fórmula de compasso, modo Anti-Trava ou volume em tempo real.
   * @param partial Atualização parcial da configuração do metrônomo.
   */
  public updateConfig(partial: Partial<MetronomeConfig>): void {
    const nextBpm =
      partial.bpm !== undefined
        ? Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(partial.bpm)))
        : this.config.bpm;

    const timeSignatureChanged =
      partial.timeSignature !== undefined &&
      partial.timeSignature !== this.config.timeSignature;

    this.config = {
      ...this.config,
      ...partial,
      bpm: nextBpm,
    };

    if (timeSignatureChanged) {
      this.currentBeatIndex = 0;
      this.currentBarIndex = 0;
    }
  }

  /**
   * Inicia o agendamento de cliques no relógio do AudioContext.
   * @throws Error se o AudioContext ainda não estiver inicializado.
   */
  public start(): void {
    if (this.isRunning) {
      return;
    }

    const context = this.getAudioContext();
    if (!context) {
      throw new Error('AudioContext não inicializado. Ative o áudio antes de iniciar o metrônomo.');
    }

    this.isRunning = true;
    this.currentBeatIndex = 0;
    this.currentBarIndex = 0;
    // Pequeno offset inicial evita corte abrupto do primeiro clique
    this.nextNoteTime = context.currentTime + 0.04;

    this.scheduleUpcomingBeats();
    this.schedulerTimerId = window.setInterval(() => {
      this.scheduleUpcomingBeats();
    }, LOOKAHEAD_MS);
  }

  /**
   * Interrompe imediatamente o agendador e cancela callbacks visuais pendentes.
   */
  public stop(): void {
    this.isRunning = false;
    if (this.schedulerTimerId !== null) {
      window.clearInterval(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }

    for (const timeoutId of this.pendingVisualTimeouts) {
      window.clearTimeout(timeoutId);
    }
    this.pendingVisualTimeouts.clear();
  }

  /**
   * Indica se o metrônomo está em execução.
   * @returns true quando o agendador está ativo.
   */
  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Agenda todos os cliques que cairão dentro da janela de lookahead em audioContext.currentTime.
   */
  private scheduleUpcomingBeats(): void {
    const context = this.getAudioContext();
    if (!this.isRunning || !context) {
      return;
    }

    while (this.nextNoteTime < context.currentTime + SCHEDULE_AHEAD_SEC) {
      this.scheduleSingleBeat(context, this.nextNoteTime);
      this.advanceBeatPointer();
    }
  }

  /**
   * Sintetiza o clique no instante exato (exceto no 4º compasso do modo Anti-Trava)
   * e agenda a atualização visual sincronizada.
   */
  private scheduleSingleBeat(context: AudioContext, scheduledTime: number): void {
    const beatsPerBar = getBeatsPerBar(this.config.timeSignature);
    const barInCycle = this.currentBarIndex % ANTI_FREEZE_CYCLE_BARS;
    const isMutedBar =
      this.config.antiFreezeEnabled && barInCycle === ANTI_FREEZE_CYCLE_BARS - 1;
    const isAccent = this.currentBeatIndex === 0;
    const isSecondaryAccent =
      this.config.timeSignature === '6/8' && this.currentBeatIndex === 3;

    if (!isMutedBar) {
      this.triggerClickSound(context, scheduledTime, isAccent, isSecondaryAccent);
    }

    const event: MetronomeBeatEvent = {
      beatIndex: this.currentBeatIndex,
      beatsPerBar,
      barInCycle,
      isMutedBar,
      isAccent,
      isSecondaryAccent,
    };

    const delayMs = Math.max(0, (scheduledTime - context.currentTime) * 1000);
    const timeoutId = window.setTimeout(() => {
      this.pendingVisualTimeouts.delete(timeoutId);
      if (this.isRunning) {
        this.beatListener?.(event);
      }
    }, delayMs);

    this.pendingVisualTimeouts.add(timeoutId);
  }

  /**
   * Sintetiza um clique percussivo curto sem estalos usando oscilador + envelope exponencial.
   */
  private triggerClickSound(
    context: AudioContext,
    time: number,
    isAccent: boolean,
    isSecondaryAccent: boolean
  ): void {
    const osc = context.createOscillator();
    const gain = context.createGain();

    const startFrequency = isAccent ? 1320 : isSecondaryAccent ? 980 : 760;
    const endFrequency = isAccent ? 880 : isSecondaryAccent ? 720 : 580;
    const peakGain =
      Math.max(0.05, Math.min(1, this.config.volume)) *
      (isAccent ? 0.55 : isSecondaryAccent ? 0.36 : 0.28);

    osc.type = isAccent ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFrequency, time);
    osc.frequency.exponentialRampToValueAtTime(endFrequency, time + 0.025);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);

    osc.connect(gain);
    gain.connect(context.destination);

    osc.start(time);
    osc.stop(time + 0.045);
  }

  /**
   * Avança os ponteiros de tempo e compasso para o próximo agendamento.
   */
  private advanceBeatPointer(): void {
    const secondsPerBeat = 60 / this.config.bpm;
    this.nextNoteTime += secondsPerBeat;

    const beatsPerBar = getBeatsPerBar(this.config.timeSignature);
    this.currentBeatIndex += 1;
    if (this.currentBeatIndex >= beatsPerBar) {
      this.currentBeatIndex = 0;
      this.currentBarIndex += 1;
    }
  }
}
