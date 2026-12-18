import { useCallback, useLayoutEffect, useRef, type KeyboardEvent } from 'react';

export type StudioModuleId = 'tuner' | 'vocal-range' | 'metronome' | 'ear-training';

interface ModuleTabItem {
  id: StudioModuleId;
  label: string;
  meta: string;
  /** Âncora do link direto (#afinador, #extensao...). */
  slug: string;
}

export const MODULE_TABS: ModuleTabItem[] = [
  { id: 'tuner', label: 'Afinador', meta: 'Voz e violão', slug: 'afinador' },
  { id: 'vocal-range', label: 'Extensão vocal', meta: 'Teste de 12 segundos', slug: 'extensao' },
  { id: 'metronome', label: 'Metrônomo', meta: '50 a 180 BPM', slug: 'metronomo' },
  { id: 'ear-training', label: 'Ouvido', meta: 'Diapasão e intervalos', slug: 'ouvido' },
];

/** Lê a aba inicial do endereço (#metronomo abre o metrônomo). */
export function readModuleFromHash(): StudioModuleId {
  if (typeof window === 'undefined') {
    return 'tuner';
  }
  const slug = window.location.hash.replace('#', '');
  return MODULE_TABS.find((tab) => tab.slug === slug)?.id ?? 'tuner';
}

/** Guarda a aba no endereço sem criar entrada no histórico nem rolar a página. */
export function writeModuleToHash(id: StudioModuleId) {
  const tab = MODULE_TABS.find((item) => item.id === id);
  if (tab && typeof window !== 'undefined') {
    window.history.replaceState(null, '', `#${tab.slug}`);
  }
}

export const getTabId = (id: StudioModuleId) => `tab-${id}`;
export const getPanelId = (id: StudioModuleId) => `painel-${id}`;

interface ModuleTabsProps {
  activeModule: StudioModuleId;
  onSelectModule: (moduleId: StudioModuleId) => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Abas dos quatro módulos. Um único indicador (a pílula de tinta) desliza até a aba clicada
 * só por transform: assume o tamanho da aba nova, parte da escala da antiga e assenta em 1.
 * Setas, Home e End movem a seleção pelo teclado (padrão WAI-ARIA de abas).
 * @param props Aba ativa e callback de seleção.
 * @returns Lista de abas acessível.
 */
export function ModuleTabs({ activeModule, onSelectModule }: ModuleTabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<Map<StudioModuleId, HTMLButtonElement>>(new Map());
  const lastBoxRef = useRef<Box | null>(null);

  const measure = useCallback((): Box | null => {
    const tab = tabRefs.current.get(activeModule);
    if (!tab) {
      return null;
    }
    return { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight };
  }, [activeModule]);

  const place = useCallback(
    (animate: boolean) => {
      const indicator = indicatorRef.current;
      const list = listRef.current;
      const next = measure();
      if (!indicator || !list || !next) {
        return;
      }

      const prev = lastBoxRef.current;
      indicator.style.width = `${next.w}px`;
      indicator.style.height = `${next.h}px`;

      if (animate && prev) {
        // Parte da posição e da escala da aba anterior, sem transição...
        indicator.classList.add('is-jump');
        indicator.style.transform = `translate(${prev.x}px, ${prev.y}px) scale(${prev.w / next.w}, ${prev.h / next.h})`;
        void indicator.offsetWidth;
        // ...e desliza até a aba nova.
        indicator.classList.remove('is-jump');
      } else {
        indicator.classList.add('is-jump');
      }

      indicator.style.transform = `translate(${next.x}px, ${next.y}px) scale(1, 1)`;
      if (!animate || !prev) {
        void indicator.offsetWidth;
        indicator.classList.remove('is-jump');
      }

      list.classList.add('has-indicator');
      lastBoxRef.current = next;
    },
    [measure]
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => place(false));
    observer.observe(list);
    return () => observer.disconnect();
  }, [place]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = MODULE_TABS.findIndex((tab) => tab.id === activeModule);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % MODULE_TABS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + MODULE_TABS.length) % MODULE_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = MODULE_TABS.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const nextTab = MODULE_TABS[nextIndex];
    if (nextTab) {
      onSelectModule(nextTab.id);
      tabRefs.current.get(nextTab.id)?.focus();
    }
  };

  return (
    <div
      ref={listRef}
      className="tabs enter-fade"
      data-step="1"
      role="tablist"
      aria-label="Módulos do estúdio"
      onKeyDown={handleKeyDown}
    >
      <span ref={indicatorRef} className="tab-indicator is-jump" aria-hidden="true" />
      {MODULE_TABS.map((tab) => {
        const isActive = tab.id === activeModule;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) {
                tabRefs.current.set(tab.id, node);
              } else {
                tabRefs.current.delete(tab.id);
              }
            }}
            id={getTabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={getPanelId(tab.id)}
            tabIndex={isActive ? 0 : -1}
            className="tab"
            onClick={() => onSelectModule(tab.id)}
          >
            <span className="tab__label">{tab.label}</span>
            <span className="tab__meta">{tab.meta}</span>
          </button>
        );
      })}
    </div>
  );
}
