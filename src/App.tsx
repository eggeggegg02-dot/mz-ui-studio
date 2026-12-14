import React from 'react';
import { ExportModal } from './components/ExportModal';
import { ImportModal } from './components/ImportModal';
import { InspectorPanel } from './components/InspectorPanel';
import { PageSidebar } from './components/PageSidebar';
import { SimulatorModal } from './components/SimulatorModal';
import { ThemeModal } from './components/ThemeModal';
import { TopBar } from './components/TopBar';
import { CanvasView } from './components/views/CanvasView';
import { FlowView } from './components/views/FlowView';
import { TreeView } from './components/views/TreeView';
import { useStudioStore } from './store/useStudioStore';

export const App: React.FC = () => {
  const viewMode = useStudioStore((s) => s.viewMode);

  return (
    <div className="h-screen w-screen flex flex-col bg-studio-bg text-slate-100 overflow-hidden">
      <TopBar />
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <PageSidebar />
        {viewMode === 'tree' && <TreeView />}
        {viewMode === 'flow' && <FlowView />}
        {viewMode === 'canvas' && <CanvasView />}
        <InspectorPanel />
      </main>
      <ImportModal />
      <ThemeModal />
      <SimulatorModal />
      <ExportModal />
    </div>
  );
};

export default App;
