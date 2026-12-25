import React, { useEffect } from 'react';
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
  const simulatorOpen = useStudioStore((s) => s.simulatorOpen);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const selectedNodeId = useStudioStore((s) => s.selectedNodeId);
  const duplicateNode = useStudioStore((s) => s.duplicateNode);
  const copySelectedNodes = useStudioStore((s) => s.copySelectedNodes);
  const pasteClipboardNodes = useStudioStore((s) => s.pasteClipboardNodes);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (simulatorOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      } else if (key === 'd' && selectedNodeId) {
        e.preventDefault();
        duplicateNode(selectedNodeId);
      } else if (key === 'c') {
        e.preventDefault();
        copySelectedNodes();
      } else if (key === 'v') {
        e.preventDefault();
        pasteClipboardNodes();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [simulatorOpen, undo, redo, selectedNodeId, duplicateNode, copySelectedNodes, pasteClipboardNodes]);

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
