export type MicrophoneErrorCode =
  | 'INSECURE_CONTEXT'
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'DEVICE_NOT_FOUND'
  | 'DEVICE_IN_USE'
  | 'UNKNOWN';

export interface MicrophoneError {
  code: MicrophoneErrorCode;
  message: string;
}

export interface AudioActivationResult {
  audioReady: boolean;
  micReady: boolean;
  micError: MicrophoneError | null;
}

const DEFAULT_FFT_SIZE = 4096;

/**
 * Traduz exceções nativas de getUserMedia em mensagens acionáveis para o músico.
 * @param err Erro capturado durante a solicitação do microfone.
 * @returns Código estruturado e mensagem clara em português.
 */
export function mapMicrophoneError(err: unknown): MicrophoneError {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return {
      code: 'INSECURE_CONTEXT',
      message:
        'O navegador exige HTTPS (ou localhost) para liberar o microfone. Metrônomo e diapasão continuam funcionando.',
    };
  }

  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return {
        code: 'PERMISSION_DENIED',
        message:
          'Permissão do microfone negada. Libere o acesso no ícone de cadeado do navegador e tente novamente.',
      };
    }

    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return {
        code: 'DEVICE_NOT_FOUND',
        message:
          'Nenhum microfone encontrado. Conecte um microfone ou interface de áudio e tente novamente.',
      };
    }

    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return {
        code: 'DEVICE_IN_USE',
        message:
          'O microfone está ocupado por outro aplicativo. Feche outros apps de áudio e tente novamente.',
      };
    }
  }

  return {
    code: 'UNKNOWN',
    message: 'Não foi possível acessar o microfone. Verifique as configurações de áudio do dispositivo.',
  };
}

/**
 * Gerencia o ciclo de vida único do AudioContext, stream de microfone e AnalyserNode.
 * Garante inicialização apenas após gesto explícito do usuário.
 */
export class AudioContextManager {
  private audioContext: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private timeDomainBuffer: Float32Array<ArrayBuffer> | null = null;

  /**
   * Inicializa ou retoma o AudioContext para síntese de som (metrônomo e diapasão).
   * @returns Instância ativa de AudioContext.
   * @throws Error caso a Web Audio API não seja suportada pelo navegador.
   */
  public async ensureAudioContext(): Promise<AudioContext> {
    if (!this.audioContext) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (!AudioContextCtor) {
        throw new Error('Este navegador não suporta a Web Audio API.');
      }

      this.audioContext = new AudioContextCtor();
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    return this.audioContext;
  }

  /**
   * Ativa o AudioContext e tenta conectar o microfone ao AnalyserNode.
   * Mesmo se o microfone falhar, mantém o AudioContext pronto para saída de áudio.
   * @returns Status da ativação do áudio de saída e da entrada de microfone.
   */
  public async activateStudioAudio(): Promise<AudioActivationResult> {
    const context = await this.ensureAudioContext();

    if (this.analyserNode && this.mediaStream?.active) {
      return { audioReady: true, micReady: true, micError: null };
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return {
        audioReady: true,
        micReady: false,
        micError: window.isSecureContext
          ? {
              code: 'UNSUPPORTED',
              message: 'Este navegador não suporta captura de microfone (MediaDevices API).',
            }
          : mapMicrophoneError(new Error('Insecure context')),
      };
    }

    try {
      // Desativamos filtros de chamada para preservar os harmônicos naturais da voz e do violão
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      this.stopMicrophone();
      this.mediaStream = stream;
      this.sourceNode = context.createMediaStreamSource(stream);
      this.analyserNode = context.createAnalyser();
      this.analyserNode.fftSize = DEFAULT_FFT_SIZE;
      this.analyserNode.smoothingTimeConstant = 0;

      this.sourceNode.connect(this.analyserNode);
      this.timeDomainBuffer = new Float32Array(
        new ArrayBuffer(this.analyserNode.fftSize * Float32Array.BYTES_PER_ELEMENT)
      );

      return { audioReady: true, micReady: true, micError: null };
    } catch (err: unknown) {
      return {
        audioReady: true,
        micReady: false,
        micError: mapMicrophoneError(err),
      };
    }
  }

  /**
   * Copia o frame atual no domínio do tempo do microfone sem alocar novos arrays.
   * @returns Buffer preenchido com amostras atuais ou null se o microfone estiver inativo.
   */
  public readTimeDomainSamples(): Float32Array<ArrayBuffer> | null {
    if (!this.analyserNode || !this.timeDomainBuffer) {
      return null;
    }

    this.analyserNode.getFloatTimeDomainData(this.timeDomainBuffer);
    return this.timeDomainBuffer;
  }

  /**
   * Retorna o AudioContext atual, se já inicializado.
   * @returns AudioContext ativo ou null.
   */
  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  /**
   * Retorna a taxa de amostragem ativa do AudioContext.
   * @returns Taxa de amostragem em Hz ou 44100 como fallback.
   */
  public getSampleRate(): number {
    return this.audioContext?.sampleRate ?? 44100;
  }

  /**
   * Encerra a captura do microfone liberando o hardware do sistema.
   */
  public stopMicrophone(): void {
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    this.timeDomainBuffer = null;
  }

  /**
   * Libera todos os recursos de áudio (microfone e AudioContext).
   */
  public async dispose(): Promise<void> {
    this.stopMicrophone();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
    }
    this.audioContext = null;
  }
}
