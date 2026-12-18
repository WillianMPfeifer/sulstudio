import { useCallback, useEffect, useState } from 'react';

export type ColorGrade = 'day' | 'night';

const STORAGE_KEY = 'evv-grade';
const THEME_COLORS: Record<ColorGrade, string> = {
  day: '#eef0f3',
  night: '#0b0c0e',
};

function readInitialGrade(): ColorGrade {
  if (typeof document === 'undefined') {
    return 'day';
  }
  return document.documentElement.getAttribute('data-grade') === 'night' ? 'night' : 'day';
}

/**
 * Grade de cor do app (claro "dia" ou escuro "noite"). O script do index.html escolhe a
 * grade antes do primeiro quadro; este hook só a troca por clique e guarda a escolha.
 * @returns A grade atual e a função que alterna entre as duas.
 */
export function useGrade() {
  const [grade, setGrade] = useState<ColorGrade>(readInitialGrade);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-grade', grade);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[grade]);
  }, [grade]);

  const toggleGrade = useCallback(() => {
    setGrade((current) => {
      const next: ColorGrade = current === 'night' ? 'day' : 'night';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Armazenamento indisponível (modo privado): a troca vale só para esta visita.
      }
      return next;
    });
  }, []);

  return { grade, toggleGrade };
}
