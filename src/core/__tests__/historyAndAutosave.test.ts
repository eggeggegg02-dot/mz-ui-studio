import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultProject } from '../defaultTemplates';
import {
  AUTOSAVE_STORAGE_KEY,
  clearAutosaveProject,
  loadAutosaveProject,
  MAX_HISTORY,
  saveAutosaveProject,
} from '../historyStorage';
import { useStudioStore } from '../../store/useStudioStore';

function installMockLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  return store;
}

function resetStoreToFreshDefault(): void {
  const fresh = createDefaultProject();
  useStudioStore.setState({
    project: fresh,
    activePageId: fresh.pages[0].id,
    selectedNodeId: fresh.pages[0].nodes[0]?.id ?? null,
    resolution: fresh.targetResolution,
    past: [],
    future: [],
    lastSavedAt: null,
    restoredFromAutosave: false,
    _isBatchingHistory: false,
  });
}

describe('historyStorage autosave', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    installMockLocalStorage();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('round-trips a valid MZUIProject through localStorage and clears cleanly', () => {
    const project = createDefaultProject();
    project.name = 'Autosave Roundtrip Test';

    const savedAt = saveAutosaveProject(project);
    expect(savedAt).toBeTruthy();

    const loaded = loadAutosaveProject();
    expect(loaded).not.toBeNull();
    expect(loaded?.project.name).toBe('Autosave Roundtrip Test');
    expect(loaded?.savedAt).toBe(savedAt);

    clearAutosaveProject();
    expect(loadAutosaveProject()).toBeNull();
  });

  it('returns null gracefully on corrupted JSON or invalid project schema', () => {
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, '{not-valid-json');
    expect(loadAutosaveProject()).toBeNull();

    window.localStorage.setItem(
      AUTOSAVE_STORAGE_KEY,
      JSON.stringify({ savedAt: '2026-12-19T00:00:00.000Z', project: { bad: true } })
    );
    expect(loadAutosaveProject()).toBeNull();
  });
});

describe('useStudioStore undo/redo & history batching', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    installMockLocalStorage();
    resetStoreToFreshDefault();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('supports undo and redo across addNode, updateNode, and deleteNode', () => {
    const initialCount = useStudioStore.getState().project.pages[0].nodes.length;

    useStudioStore.getState().addNode('image');
    const addedId = useStudioStore.getState().selectedNodeId!;
    expect(useStudioStore.getState().project.pages[0].nodes.length).toBe(initialCount + 1);
    expect(useStudioStore.getState().past.length).toBe(1);

    useStudioStore.getState().updateNode(addedId, (n) => ({ ...n, name: 'Banner Logo' }));
    expect(useStudioStore.getState().past.length).toBe(2);

    useStudioStore.getState().deleteNode(addedId);
    expect(useStudioStore.getState().project.pages[0].nodes.length).toBe(initialCount);
    expect(useStudioStore.getState().past.length).toBe(3);

    // Undo delete -> node returns with updated name
    useStudioStore.getState().undo();
    const restoredNode = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === addedId);
    expect(restoredNode?.name).toBe('Banner Logo');
    expect(useStudioStore.getState().future.length).toBe(1);

    // Undo rename -> node still exists with default name
    useStudioStore.getState().undo();
    const beforeRename = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === addedId);
    expect(beforeRename).toBeDefined();
    expect(beforeRename?.name).not.toBe('Banner Logo');

    // Undo add -> back to initial count
    useStudioStore.getState().undo();
    expect(useStudioStore.getState().project.pages[0].nodes.length).toBe(initialCount);
    expect(useStudioStore.getState().past.length).toBe(0);
    expect(useStudioStore.getState().future.length).toBe(3);

    // Redo add + rename
    useStudioStore.getState().redo();
    useStudioStore.getState().redo();
    const redone = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === addedId);
    expect(redone?.name).toBe('Banner Logo');

    // New mutation clears redo stack
    useStudioStore.getState().setProjectName('Branched Project');
    expect(useStudioStore.getState().future.length).toBe(0);
  });

  it('collapses a drag/resize history batch into 1 undo step and discards no-op batches', () => {
    const targetNode = useStudioStore.getState().project.pages[0].nodes[0];
    const startX = targetNode.layout.x;

    // No-op batch (click without dragging)
    useStudioStore.getState().beginHistoryBatch();
    useStudioStore.getState().endHistoryBatch();
    expect(useStudioStore.getState().past.length).toBe(0);

    // Multi-frame drag batch
    useStudioStore.getState().beginHistoryBatch();
    for (let step = 1; step <= 5; step++) {
      useStudioStore.getState().updateNode(targetNode.id, (n) => ({
        ...n,
        layout: { ...n.layout, x: startX + step * 10 },
      }));
    }
    useStudioStore.getState().endHistoryBatch();

    expect(useStudioStore.getState().past.length).toBe(1);
    const movedNode = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === targetNode.id);
    expect(movedNode?.layout.x).toBe(startX + 50);
    expect(useStudioStore.getState().lastSavedAt).toBeTruthy();

    // Single undo returns all the way to startX
    useStudioStore.getState().undo();
    const revertedNode = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === targetNode.id);
    expect(revertedNode?.layout.x).toBe(startX);
  });

  it('caps the undo history stack at MAX_HISTORY entries', () => {
    for (let i = 0; i < MAX_HISTORY + 15; i++) {
      useStudioStore.getState().setProjectName(`Version ${i}`);
    }
    expect(useStudioStore.getState().past.length).toBe(MAX_HISTORY);
    expect(useStudioStore.getState().project.name).toBe(`Version ${MAX_HISTORY + 14}`);
  });
});
