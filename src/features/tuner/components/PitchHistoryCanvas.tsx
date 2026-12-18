import { useEffect, useRef } from 'react';
import { useAudioStudio } from '../../../shared/context/AudioStudioContext';
import {
  convertFrequencyToMidi,
  convertMidiToNoteInfo,
} from '../../../shared/utils/music-theory';
import { getTuningZone, type PitchHistoryPoint } from '../types/tuner.types';

const HISTORY_WINDOW_MS = 8000;
const VISIBLE_SEMITONES = 12;
const LEFT_AXIS_WIDTH = 48;
const BOTTOM_AXIS_HEIGHT = 26;
const DEFAULT_CENTER_MIDI = 55; // G3 como centro inicial neutro para voz/violão

interface CanvasPalette {
  ok: string;
  warn: string;
  off: string;
  ink: string;
  muted: string;
}

/** Lê as cores do tema atual nos tokens CSS, para o gráfico seguir a grade dia ou noite. */
function readCanvasPalette(): CanvasPalette {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;
  return {
    ok: read('--ok', '#116a32'),
    warn: read('--warn', '#874d00'),
    off: read('--off', '#c4221c'),
    ink: read('--ink', '#0b0c0e'),
    muted: read('--muted', '#5d6470'),
  };
}

function readCardColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || '#f7f8fa';
}

function getStrokeColorForCents(cents: number | null, palette: CanvasPalette): string {
  const zone = getTuningZone(cents);
  if (zone === 'in-tune') {
    return palette.ok;
  }
  if (zone === 'close') {
    return palette.warn;
  }
  return palette.off;
}

interface PitchHistoryCanvasProps {
  isActive: boolean;
}

/**
 * Renderiza um gráfico Canvas rolante dos últimos 8 segundos de pitch vocal/violão,
 * com grade automática de semitons e coloração por precisão em cents.
 * @param props Controla a execução do loop visual conforme a visibilidade da aba.
 * @returns Container responsivo com Canvas de 60 FPS.
 */
export function PitchHistoryCanvas({ isActive }: PitchHistoryCanvasProps) {
  const { isMicReady, subscribePitch } = useAudioStudio();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<PitchHistoryPoint[]>([]);
  const centerMidiRef = useRef<number>(DEFAULT_CENTER_MIDI);

  // Coleta amostras diretamente no ref sem causar re-renders do React
  useEffect(() => {
    if (!isMicReady) {
      historyRef.current = [];
      return undefined;
    }

    return subscribePitch((sample) => {
      const midi =
        sample.frequency !== null ? convertFrequencyToMidi(sample.frequency) : null;
      const cents = sample.note?.cents ?? null;

      if (midi !== null) {
        // Suaviza o centro vertical para acompanhar mudanças de frase sem saltos bruscos
        centerMidiRef.current += (midi - centerMidiRef.current) * 0.04;
      }

      historyRef.current.push({
        timestamp: sample.timestamp,
        midi,
        cents,
      });

      const cutoff = sample.timestamp - HISTORY_WINDOW_MS - 400;
      while (
        historyRef.current.length > 0 &&
        (historyRef.current[0]?.timestamp ?? 0) < cutoff
      ) {
        historyRef.current.shift();
      }
    });
  }, [isMicReady, subscribePitch]);

  // Loop dedicado de desenho em Canvas ajustado para telas HiDPI/mobile (pausa quando a aba está oculta)
  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    let animationFrameId = 0;

    const renderFrame = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const palette = readCanvasPalette();

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const plotWidth = width - LEFT_AXIS_WIDTH;
      const plotHeight = height - BOTTOM_AXIS_HEIGHT;
      const minMidi = centerMidiRef.current - VISIBLE_SEMITONES / 2;
      const maxMidi = centerMidiRef.current + VISIBLE_SEMITONES / 2;

      const mapMidiToY = (midi: number): number =>
        plotHeight - ((midi - minMidi) / (maxMidi - minMidi)) * plotHeight;

      const mapTimeToX = (timestamp: number): number => {
        const ageMs = now - timestamp;
        const ratio = 1 - ageMs / HISTORY_WINDOW_MS;
        return LEFT_AXIS_WIDTH + ratio * plotWidth;
      };

      // Grade horizontal por semitom
      ctx.font = '13px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const startSemitone = Math.ceil(minMidi);
      const endSemitone = Math.floor(maxMidi);
      for (let midi = startSemitone; midi <= endSemitone; midi += 1) {
        const y = mapMidiToY(midi);
        const noteInfo = convertMidiToNoteInfo(midi);
        const isNatural = !noteInfo.noteName.includes('#');

        ctx.strokeStyle = palette.ink;
        ctx.globalAlpha = isNatural ? 0.1 : 0.045;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(LEFT_AXIS_WIDTH, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        ctx.globalAlpha = 1;

        if (isNatural) {
          ctx.fillStyle = palette.muted;
          ctx.fillText(noteInfo.fullName, LEFT_AXIS_WIDTH - 6, y);
        }
      }

      // Marcadores verticais de tempo (últimos 8 segundos)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let sec = 0; sec <= 8; sec += 2) {
        const x = LEFT_AXIS_WIDTH + ((8 - sec) / 8) * plotWidth;
        ctx.strokeStyle = palette.ink;
        ctx.globalAlpha = 0.06;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, plotHeight);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.fillStyle = palette.muted;
        const label = sec === 0 ? 'Agora' : `-${sec}s`;
        const clampedX = Math.min(width - 24, Math.max(LEFT_AXIS_WIDTH + 16, x));
        ctx.fillText(label, clampedX, plotHeight + 5);
      }

      // Traço contínuo da voz/violão colorido conforme afinação
      const points = historyRef.current;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const curr = points[i];
        if (
          !prev ||
          !curr ||
          prev.midi === null ||
          curr.midi === null ||
          curr.timestamp - prev.timestamp > 160 ||
          Math.abs(curr.midi - prev.midi) > 5
        ) {
          continue;
        }

        const x1 = mapTimeToX(prev.timestamp);
        const x2 = mapTimeToX(curr.timestamp);
        if (x2 < LEFT_AXIS_WIDTH) {
          continue;
        }

        ctx.strokeStyle = getStrokeColorForCents(curr.cents, palette);
        ctx.beginPath();
        ctx.moveTo(Math.max(LEFT_AXIS_WIDTH, x1), mapMidiToY(prev.midi));
        ctx.lineTo(x2, mapMidiToY(curr.midi));
        ctx.stroke();
      }

      // Ponto luminoso na extremidade atual
      const latest = points[points.length - 1];
      if (latest && latest.midi !== null && now - latest.timestamp < 220) {
        const dotX = mapTimeToX(latest.timestamp);
        const dotY = mapMidiToY(latest.midi);
        const dotColor = getStrokeColorForCents(latest.cents, palette);

        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!isMicReady) {
        ctx.fillStyle = palette.muted;
        ctx.font = '14px "Geist Variable", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const message =
          plotWidth >= 380 ? 'Ligue o microfone para ver o traço da afinação' : 'Ligue o microfone';
        const textWidth = ctx.measureText(message).width;
        const boxX = LEFT_AXIS_WIDTH + plotWidth / 2 - textWidth / 2 - 12;
        ctx.fillStyle = readCardColor();
        ctx.fillRect(boxX, plotHeight / 2 - 14, textWidth + 24, 28);
        ctx.fillStyle = palette.muted;
        ctx.fillText(message, LEFT_AXIS_WIDTH + plotWidth / 2, plotHeight / 2);
      }

      ctx.restore();
      animationFrameId = window.requestAnimationFrame(renderFrame);
    };

    animationFrameId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [isActive, isMicReady]);

  return (
    <div className="pitch-canvas-frame">
      <canvas
        ref={canvasRef}
        className="pitch-canvas"
        role="img"
        aria-label="Gráfico da afinação nos últimos 8 segundos"
      />
    </div>
  );
}
