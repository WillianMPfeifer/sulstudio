import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AudioContextManager,
  type MicrophoneError,
} from '../../audio/audioContextManager';
import { detectPitch, type PitchDetectionResult } from '../../audio/pitchDetector';
import { MetronomeEngine } from '../../audio/metronomeEngine';
import { StudioSynth } from '../../audio/synth';

export interface LivePitchSample extends PitchDetectionResult {
  timestamp: number;
}

export type PitchListener = (sample: LivePitchSample) => void;

export interface AudioStudioContextValue {
  isAudioReady: boolean;
  isMicReady: boolean;
  isActivating: boolean;
  micError: MicrophoneError | null;
  inputLevel: number;
  rmsThreshold: number;
  activateAudioAndMic: () => Promise<void>;
  ensureAudioOutput: () => Promise<boolean>;
  stopMicrophone: () => void;
  setRmsThreshold: (threshold: number) => void;
  subscribePitch: (listener: PitchListener) => () => void;
  getSynth: () => StudioSynth;
  getMetronome: () => MetronomeEngine;
}

const AudioStudioContext = createContext<AudioStudioContextValue | null>(null);

const DEFAULT_RMS_THRESHOLD = 0.015;
const VU_UPDATE_INTERVAL_MS = 65;

interface AudioStudioProviderProps {
  children: ReactNode;
}

/**
 * Provedor global que compartilha um único AudioContext, fluxo de microfone,
 * loop de leitura em tempo real (requestAnimationFrame), metrônomo e sintetizador.
 * @param props Componentes filhos da aplicação.
 * @returns Context provider do estúdio de áudio.
 */
export function AudioStudioProvider({ children }: AudioStudioProviderProps) {
  const managerRef = useRef<AudioContextManager | null>(null);
  const synthRef = useRef<StudioSynth | null>(null);
  const metronomeRef = useRef<MetronomeEngine | null>(null);
  const listenersRef = useRef<Set<PitchListener>>(new Set());
  const rmsThresholdRef = useRef<number>(DEFAULT_RMS_THRESHOLD);

  if (!managerRef.current) {
    managerRef.current = new AudioContextManager();
  }
  if (!synthRef.current) {
    synthRef.current = new StudioSynth(() => managerRef.current?.getAudioContext() ?? null);
  }
  if (!metronomeRef.current) {
    metronomeRef.current = new MetronomeEngine(
      () => managerRef.current?.getAudioContext() ?? null,
      {
        bpm: 92,
        timeSignature: '4/4',
        antiFreezeEnabled: false,
        volume: 0.75,
      }
    );
  }

  const [isAudioReady, setIsAudioReady] = useState(false);
  const [isMicReady, setIsMicReady] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [micError, setMicError] = useState<MicrophoneError | null>(null);
  const [inputLevel, setInputLevel] = useState(0);
  const [rmsThreshold, setRmsThresholdState] = useState(DEFAULT_RMS_THRESHOLD);

  const setRmsThreshold = useCallback((threshold: number) => {
    const clamped = Math.max(0.004, Math.min(0.08, threshold));
    rmsThresholdRef.current = clamped;
    setRmsThresholdState(clamped);
  }, []);

  const ensureAudioOutput = useCallback(async (): Promise<boolean> => {
    try {
      await managerRef.current?.ensureAudioContext();
      setIsAudioReady(true);
      return true;
    } catch (err: unknown) {
      setMicError({
        code: 'UNSUPPORTED',
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível inicializar o motor de áudio do navegador.',
      });
      return false;
    }
  }, []);

  const activateAudioAndMic = useCallback(async () => {
    if (!managerRef.current) {
      return;
    }

    setIsActivating(true);
    setMicError(null);
    try {
      const result = await managerRef.current.activateStudioAudio();
      setIsAudioReady(result.audioReady);
      setIsMicReady(result.micReady);
      setMicError(result.micError);
    } catch (err: unknown) {
      setMicError({
        code: 'UNKNOWN',
        message:
          err instanceof Error
            ? err.message
            : 'Erro inesperado ao inicializar áudio e microfone.',
      });
    } finally {
      setIsActivating(false);
    }
  }, []);

  const stopMicrophone = useCallback(() => {
    managerRef.current?.stopMicrophone();
    setIsMicReady(false);
    setInputLevel(0);
  }, []);

  const subscribePitch = useCallback((listener: PitchListener): (() => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Loop contínuo em requestAnimationFrame sem disparar re-render React global a cada frame
  useEffect(() => {
    if (!isMicReady) {
      return undefined;
    }

    let animationFrameId = 0;
    let lastVuUpdate = 0;

    const processAudioFrame = (now: number) => {
      const manager = managerRef.current;
      const samples = manager?.readTimeDomainSamples();

      if (manager && samples) {
        const detection = detectPitch(samples, manager.getSampleRate(), {
          rmsThreshold: rmsThresholdRef.current,
        });

        const liveSample: LivePitchSample = {
          ...detection,
          timestamp: now,
        };

        for (const listener of listenersRef.current) {
          listener(liveSample);
        }

        if (now - lastVuUpdate >= VU_UPDATE_INTERVAL_MS) {
          lastVuUpdate = now;
          // Escala perceptiva suave para o medidor de entrada no cabeçalho
          const normalizedLevel = Math.min(1, detection.rms * 6.5);
          setInputLevel(normalizedLevel);
        }
      }

      animationFrameId = window.requestAnimationFrame(processAudioFrame);
    };

    animationFrameId = window.requestAnimationFrame(processAudioFrame);
    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [isMicReady]);

  useEffect(() => {
    return () => {
      metronomeRef.current?.stop();
      synthRef.current?.stopAll();
      void managerRef.current?.dispose();
    };
  }, []);

  const value = useMemo<AudioStudioContextValue>(
    () => ({
      isAudioReady,
      isMicReady,
      isActivating,
      micError,
      inputLevel,
      rmsThreshold,
      activateAudioAndMic,
      ensureAudioOutput,
      stopMicrophone,
      setRmsThreshold,
      subscribePitch,
      getSynth: () => synthRef.current as StudioSynth,
      getMetronome: () => metronomeRef.current as MetronomeEngine,
    }),
    [
      isAudioReady,
      isMicReady,
      isActivating,
      micError,
      inputLevel,
      rmsThreshold,
      activateAudioAndMic,
      ensureAudioOutput,
      stopMicrophone,
      setRmsThreshold,
      subscribePitch,
    ]
  );

  return (
    <AudioStudioContext.Provider value={value}>{children}</AudioStudioContext.Provider>
  );
}

/**
 * Hook para acessar os controles de áudio, microfone, metrônomo e sintetizador.
 * @returns Interface do contexto global AudioStudioContext.
 * @throws Error se usado fora de AudioStudioProvider.
 */
export function useAudioStudio(): AudioStudioContextValue {
  const ctx = useContext(AudioStudioContext);
  if (!ctx) {
    throw new Error('useAudioStudio deve ser utilizado dentro de AudioStudioProvider.');
  }
  return ctx;
}
