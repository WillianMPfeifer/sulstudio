import { useCallback, useState, type ReactNode } from 'react';
import { AudioStudioProvider } from './shared/context/AudioStudioContext';
import { AudioHeader } from './shared/components/AudioHeader';
import {
  ModuleTabs,
  getPanelId,
  getTabId,
  readModuleFromHash,
  writeModuleToHash,
  type StudioModuleId,
} from './shared/components/ModuleTabs';
import { TunerPanel } from './features/tuner/components/TunerPanel';
import { VocalRangePanel } from './features/vocal-range/components/VocalRangePanel';
import { MetronomePanel } from './features/metronome/components/MetronomePanel';
import { EarTrainingPanel } from './features/ear-training/components/EarTrainingPanel';

interface ModulePanelProps {
  id: StudioModuleId;
  activeModule: StudioModuleId;
  children: ReactNode;
}

/**
 * Painel de uma aba. Fica montado quando oculto para preservar resultados,
 * metrônomo e pontuação ao trocar de aba.
 */
function ModulePanel({ id, activeModule, children }: ModulePanelProps) {
  return (
    <div
      id={getPanelId(id)}
      role="tabpanel"
      aria-labelledby={getTabId(id)}
      hidden={activeModule !== id}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

/**
 * Componente raiz do Estúdio Voz & Violão.
 * @returns Interface completa da aplicação.
 */
export function App() {
  const [activeModule, setActiveModule] = useState<StudioModuleId>(readModuleFromHash);

  const selectModule = useCallback((id: StudioModuleId) => {
    setActiveModule(id);
    writeModuleToHash(id);
  }, []);

  return (
    <AudioStudioProvider>
      <AudioHeader />

      <main id="conteudo" className="wrap app-main">
        <div className="app-intro">
          <p className="app-intro__lead enter-fade" data-step="0">
            Afinador, teste de extensão vocal, metrônomo e treino de ouvido para quem canta e
            toca violão. O som do microfone é analisado no seu navegador e não sai do aparelho.
          </p>
        </div>

        <ModuleTabs activeModule={activeModule} onSelectModule={selectModule} />

        <ModulePanel id="tuner" activeModule={activeModule}>
          <TunerPanel isActive={activeModule === 'tuner'} />
        </ModulePanel>
        <ModulePanel id="vocal-range" activeModule={activeModule}>
          <VocalRangePanel />
        </ModulePanel>
        <ModulePanel id="metronome" activeModule={activeModule}>
          <MetronomePanel />
        </ModulePanel>
        <ModulePanel id="ear-training" activeModule={activeModule}>
          <EarTrainingPanel isActive={activeModule === 'ear-training'} />
        </ModulePanel>
      </main>
    </AudioStudioProvider>
  );
}

export default App;
