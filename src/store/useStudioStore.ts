import { create } from 'zustand';
import {
  alignMultipleNodes,
  computeZIndexReorder,
  type MultiAlignMode,
  type ZOrderAction,
} from '../core/layoutAlignment';
import { createDefaultLayout, createDefaultPages, createDefaultProject, createDefaultStyle } from '../core/defaultTemplates';
import {
  clearAutosaveProject,
  loadAutosaveProject,
  MAX_HISTORY,
  saveAutosaveProject,
} from '../core/historyStorage';
import { createSampleMZProjectData } from '../core/mzParser';
import { validateProject } from '../core/schemaValidator';
import { applyThemeToNode, type UIThemePreset } from '../core/themePresets';
import { persistLocale, resolveInitialLocale, type StudioLocale } from '../i18n';
import type { ImportedMZProjectData } from '../types/mzData';
import type {
  MZUIProject,
  ResolutionPreset,
  StudioViewMode,
  UIModuleGroup,
  UINode,
  UINodeType,
  UIPage,
} from '../types/schema';

interface StudioState {
  project: MZUIProject;
  mzData: ImportedMZProjectData;
  activePageId: string;
  selectedNodeId: string | null;
  selectedNodeIds: string[];
  clipboardNodes: UINode[];
  viewMode: StudioViewMode;
  resolution: ResolutionPreset;
  locale: StudioLocale;
  snapEnabled: boolean;
  importModalOpen: boolean;
  themeModalOpen: boolean;
  simulatorOpen: boolean;
  exportModalOpen: boolean;
  past: MZUIProject[];
  future: MZUIProject[];
  lastSavedAt: string | null;
  restoredFromAutosave: boolean;
  _isBatchingHistory: boolean;

  setViewMode: (mode: StudioViewMode) => void;
  setResolution: (res: ResolutionPreset) => void;
  setLocale: (locale: StudioLocale) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setActivePage: (pageId: string) => void;
  selectNode: (nodeId: string | null) => void;
  toggleSelectNode: (nodeId: string) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  setImportModalOpen: (open: boolean) => void;
  setThemeModalOpen: (open: boolean) => void;
  setSimulatorOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;

  undo: () => void;
  redo: () => void;
  beginHistoryBatch: () => void;
  endHistoryBatch: () => void;
  clearAutosaveAndReset: () => void;

  setProjectName: (name: string) => void;
  setMZData: (data: ImportedMZProjectData) => void;
  registerImageAsset: (canonicalPath: string, previewUrl: string) => void;
  loadProjectJson: (rawJson: string) => { ok: boolean; error?: string };
  exportProjectJson: () => string;

  addCustomPage: (name: string, moduleGroup: UIModuleGroup, isPopup?: boolean) => void;
  deleteCustomPage: (pageId: string) => void;
  resetActivePageTemplate: () => void;
  applyTheme: (theme: UIThemePreset, scope: 'page' | 'project') => void;

  addNode: (type: UINodeType, parentId?: string | null) => void;
  updateNode: (nodeId: string, updater: (node: UINode) => UINode) => void;
  updateNodesBatch: (patches: Record<string, (node: UINode) => UINode>) => void;
  deleteNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => void;
  reorderNodeZIndex: (nodeId: string, action: ZOrderAction) => void;
  toggleNodeLock: (nodeId: string) => void;
  toggleNodeEditorHidden: (nodeId: string) => void;
  alignSelectedNodes: (mode: MultiAlignMode) => void;
  copySelectedNodes: () => number;
  pasteClipboardNodes: () => number;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const NODE_TYPE_LABELS: Record<UINodeType, string> = {
  container: '排版容器',
  window: 'MZ 視窗',
  button: '互動按鈕',
  text: '文字標籤',
  image: '圖片元件',
  icon: 'MZ 圖示',
  face: '角色臉圖',
  gauge: '數值進度條',
  list: '捲動清單',
};

const autosaveSnapshot = loadAutosaveProject();
const initialProject = autosaveSnapshot ? autosaveSnapshot.project : createDefaultProject();

function pushPast(past: MZUIProject[], snapshot: MZUIProject): MZUIProject[] {
  const next = [...past, snapshot];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

function commitProjectUpdate(
  state: StudioState,
  nextProject: MZUIProject
): Partial<StudioState> {
  if (state._isBatchingHistory) {
    return { project: nextProject };
  }
  const savedAt = saveAutosaveProject(nextProject);
  return {
    project: nextProject,
    past: pushPast(state.past, state.project),
    future: [],
    lastSavedAt: savedAt ?? state.lastSavedAt,
  };
}

export const useStudioStore = create<StudioState>((set, get) => ({
  project: initialProject,
  mzData: createSampleMZProjectData(),
  activePageId: initialProject.pages[0].id,
  selectedNodeId: initialProject.pages[0].nodes[0]?.id ?? null,
  selectedNodeIds: initialProject.pages[0].nodes[0]?.id ? [initialProject.pages[0].nodes[0].id] : [],
  clipboardNodes: [],
  viewMode: 'canvas',
  resolution: initialProject.targetResolution,
  locale: resolveInitialLocale(),
  snapEnabled: true,
  importModalOpen: false,
  themeModalOpen: false,
  simulatorOpen: false,
  exportModalOpen: false,
  past: [],
  future: [],
  lastSavedAt: autosaveSnapshot ? autosaveSnapshot.savedAt : null,
  restoredFromAutosave: Boolean(autosaveSnapshot),
  _isBatchingHistory: false,

  setViewMode: (viewMode) => set({ viewMode }),
  setLocale: (locale) => {
    persistLocale(locale);
    set({ locale });
  },
  setResolution: (resolution) =>
    set((state) => ({
      resolution,
      ...commitProjectUpdate(state, {
        ...state.project,
        targetResolution: resolution,
        updatedAt: new Date().toISOString(),
      }),
    })),
  setSnapEnabled: (snapEnabled) => set({ snapEnabled }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const nextFuture = [state.project, ...state.future].slice(0, MAX_HISTORY);
      const activePage =
        previous.pages.find((p) => p.id === state.activePageId) ?? previous.pages[0];
      const selectedStillExists = activePage?.nodes.some((n) => n.id === state.selectedNodeId);
      const savedAt = saveAutosaveProject(previous);
      return {
        project: previous,
        resolution: previous.targetResolution,
        activePageId: activePage?.id ?? state.activePageId,
        selectedNodeId: selectedStillExists
          ? state.selectedNodeId
          : activePage?.nodes[0]?.id ?? null,
        past: nextPast,
        future: nextFuture,
        lastSavedAt: savedAt ?? state.lastSavedAt,
        _isBatchingHistory: false,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const nextFuture = state.future.slice(1);
      const nextPast = pushPast(state.past, state.project);
      const activePage = next.pages.find((p) => p.id === state.activePageId) ?? next.pages[0];
      const selectedStillExists = activePage?.nodes.some((n) => n.id === state.selectedNodeId);
      const savedAt = saveAutosaveProject(next);
      return {
        project: next,
        resolution: next.targetResolution,
        activePageId: activePage?.id ?? state.activePageId,
        selectedNodeId: selectedStillExists
          ? state.selectedNodeId
          : activePage?.nodes[0]?.id ?? null,
        past: nextPast,
        future: nextFuture,
        lastSavedAt: savedAt ?? state.lastSavedAt,
        _isBatchingHistory: false,
      };
    }),

  beginHistoryBatch: () =>
    set((state) => {
      if (state._isBatchingHistory) return state;
      return {
        past: pushPast(state.past, state.project),
        future: [],
        _isBatchingHistory: true,
      };
    }),

  endHistoryBatch: () =>
    set((state) => {
      if (!state._isBatchingHistory) return state;
      const lastSnap = state.past[state.past.length - 1];
      if (lastSnap === state.project) {
        return {
          past: state.past.slice(0, -1),
          _isBatchingHistory: false,
        };
      }
      const savedAt = saveAutosaveProject(state.project);
      return {
        _isBatchingHistory: false,
        lastSavedAt: savedAt ?? state.lastSavedAt,
      };
    }),

  clearAutosaveAndReset: () =>
    set((state) => {
      clearAutosaveProject();
      const fresh = createDefaultProject();
      return {
        ...commitProjectUpdate(state, fresh),
        resolution: fresh.targetResolution,
        activePageId: fresh.pages[0].id,
        selectedNodeId: fresh.pages[0].nodes[0]?.id ?? null,
        restoredFromAutosave: false,
      };
    }),

  setActivePage: (activePageId) =>
    set((state) => {
      const target = state.project.pages.find((p) => p.id === activePageId);
      const firstId = target?.nodes[0]?.id ?? null;
      return {
        activePageId,
        selectedNodeId: firstId,
        selectedNodeIds: firstId ? [firstId] : [],
      };
    }),

  selectNode: (selectedNodeId) =>
    set({
      selectedNodeId,
      selectedNodeIds: selectedNodeId ? [selectedNodeId] : [],
    }),

  toggleSelectNode: (nodeId) =>
    set((state) => {
      const exists = state.selectedNodeIds.includes(nodeId);
      const nextIds = exists
        ? state.selectedNodeIds.filter((id) => id !== nodeId)
        : [...state.selectedNodeIds, nodeId];
      const primary = nextIds.length > 0 ? nextIds[nextIds.length - 1] : null;
      return {
        selectedNodeId: primary,
        selectedNodeIds: nextIds,
      };
    }),

  setSelectedNodeIds: (ids) =>
    set(() => {
      const unique = Array.from(new Set(ids));
      return {
        selectedNodeIds: unique,
        selectedNodeId: unique.length > 0 ? unique[unique.length - 1] : null,
      };
    }),
  setImportModalOpen: (importModalOpen) => set({ importModalOpen }),
  setThemeModalOpen: (themeModalOpen) => set({ themeModalOpen }),
  setSimulatorOpen: (simulatorOpen) => set({ simulatorOpen }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),

  setProjectName: (name) =>
    set((state) =>
      commitProjectUpdate(state, {
        ...state.project,
        name,
        updatedAt: new Date().toISOString(),
      })
    ),

  registerImageAsset: (canonicalPath, previewUrl) =>
    set((state) => ({
      mzData: {
        ...state.mzData,
        imageAssets: {
          ...state.mzData.imageAssets,
          [canonicalPath]: previewUrl,
        },
      },
    })),

  setMZData: (mzData) => {
    const sys = mzData.system;
    let nextRes = get().resolution;
    if (sys) {
      if (sys.screenWidth === 1280 && sys.screenHeight === 720) nextRes = '1280x720';
      else if (sys.screenWidth === 1920 && sys.screenHeight === 1080) nextRes = '1920x1080';
      else if (sys.screenWidth === 816 && sys.screenHeight === 624) nextRes = '816x624';
    }

    set((state) => {
      // If the mounted MZ folder already contains MZ_CustomUI_Runtime.js or .mzui.json, restore its UI layout!
      if (mzData.extractedUIProject) {
        const restored = mzData.extractedUIProject;
        return {
          mzData,
          project: restored,
          resolution: restored.targetResolution || nextRes,
          activePageId: restored.pages[0]?.id ?? state.activePageId,
          selectedNodeId: restored.pages[0]?.nodes[0]?.id ?? null,
        };
      }

      // Otherwise sync project title and title_logo node text to the imported MZ project's real gameTitle
      const syncedPages = sys?.gameTitle
        ? state.project.pages.map((p) => {
            if (p.targetScene !== 'Scene_Title') return p;
            return {
              ...p,
              nodes: p.nodes.map((n) =>
                n.id === 'title_logo' && (n.text === 'MZ UI Studio Demo' || !n.text)
                  ? { ...n, text: sys.gameTitle }
                  : n
              ),
            };
          })
        : state.project.pages;

      return {
        mzData,
        resolution: nextRes,
        project: {
          ...state.project,
          name: sys?.gameTitle ? `${sys.gameTitle} — 自訂 UI` : state.project.name,
          targetResolution: nextRes,
          pages: syncedPages,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  },

  loadProjectJson: (rawJson) => {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      const check = validateProject(parsed);
      if (!check.valid) {
        return { ok: false, error: check.issues.map((i) => i.message).join('；') };
      }
      const proj = parsed as MZUIProject;
      set((state) => ({
        ...commitProjectUpdate(state, proj),
        activePageId: proj.pages[0].id,
        selectedNodeId: proj.pages[0].nodes[0]?.id ?? null,
        resolution: proj.targetResolution,
      }));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : '無效的 JSON 檔案' };
    }
  },

  exportProjectJson: () => {
    const { project } = get();
    return JSON.stringify({ ...project, updatedAt: new Date().toISOString() }, null, 2);
  },

  addCustomPage: (name, moduleGroup, isPopup = true) => {
    const pageId = makeId('page');
    const rootWinId = makeId('win');
    const newPage: UIPage = {
      id: pageId,
      name: name.trim() || '自訂子頁面',
      moduleGroup,
      targetScene: 'Custom_Overlay',
      isBuiltIn: false,
      isPopup,
      description: '自訂擴充子頁面或彈窗',
      nodes: [
        {
          id: rootWinId,
          name: '主視窗容器',
          type: 'window',
          parentId: null,
          zIndex: 10,
          visibleCondition: { type: 'always' },
          layout: createDefaultLayout({
            mode: 'anchor',
            anchor: 'center',
            x: 0,
            y: 0,
            width: 520,
            height: 360,
            flexDirection: 'column',
            padding: 16,
            gap: 10,
          }),
          style: createDefaultStyle(),
          action: { type: 'none' },
          dataBinding: { source: 'static' },
        },
      ],
    };

    set((state) => ({
      ...commitProjectUpdate(state, {
        ...state.project,
        updatedAt: new Date().toISOString(),
        pages: [...state.project.pages, newPage],
      }),
      activePageId: pageId,
      selectedNodeId: rootWinId,
    }));
  },

  deleteCustomPage: (pageId) =>
    set((state) => {
      const target = state.project.pages.find((p) => p.id === pageId);
      if (!target || target.isBuiltIn) return state;
      const pages = state.project.pages.filter((p) => p.id !== pageId);
      const nextActive = state.activePageId === pageId ? pages[0].id : state.activePageId;
      return {
        ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
        activePageId: nextActive,
        selectedNodeId: pages.find((p) => p.id === nextActive)?.nodes[0]?.id ?? null,
      };
    }),

  resetActivePageTemplate: () =>
    set((state) => {
      const builtInDefaults = createDefaultPages();
      const matched = builtInDefaults.find((p) => p.id === state.activePageId);
      if (!matched) return state;
      const pages = state.project.pages.map((p) => (p.id === state.activePageId ? matched : p));
      return {
        ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
        selectedNodeId: matched.nodes[0]?.id ?? null,
      };
    }),

  applyTheme: (theme, scope) =>
    set((state) => {
      const pages = state.project.pages.map((p) => {
        if (scope === 'page' && p.id !== state.activePageId) return p;
        return {
          ...p,
          nodes: p.nodes.map((n) => applyThemeToNode(n, theme)),
        };
      });
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  addNode: (type, parentId = null) =>
    set((state) => {
      const newNodeId = makeId(type);
      const isChild = parentId !== null;
      const newNode: UINode = {
        id: newNodeId,
        name: `新增${NODE_TYPE_LABELS[type]}`,
        type,
        parentId,
        zIndex: isChild ? 5 : 2,
        visibleCondition: { type: 'always' },
        layout: createDefaultLayout({
          x: isChild ? 0 : 40,
          y: isChild ? 0 : 40,
          width:
            type === 'button'
              ? 180
              : type === 'text'
              ? 200
              : type === 'gauge'
              ? 200
              : type === 'icon'
              ? 48
              : type === 'face'
              ? 144
              : type === 'image'
              ? 160
              : 280,
          height:
            type === 'button'
              ? 42
              : type === 'text'
              ? 32
              : type === 'gauge'
              ? 24
              : type === 'icon'
              ? 48
              : type === 'face'
              ? 144
              : type === 'image'
              ? 160
              : 160,
          flexDirection: type === 'container' || type === 'window' ? 'column' : 'none',
        }),
        style: createDefaultStyle({
          borderStyle:
            type === 'text' || type === 'container' || type === 'image' || type === 'icon'
              ? 'none'
              : type === 'button'
              ? 'rounded-solid'
              : 'windowskin',
          backgroundColor:
            type === 'text' || type === 'container' || type === 'image' || type === 'icon' || type === 'face'
              ? 'transparent'
              : type === 'button'
              ? '#232c47'
              : '#1a2035',
          textAlign: type === 'button' ? 'center' : 'left',
          gaugeColor1: type === 'gauge' ? '#e08040' : undefined,
          gaugeColor2: type === 'gauge' ? '#f0c040' : undefined,
          imageFit: type === 'image' ? 'contain' : undefined,
        }),
        text: type === 'button' ? '按鈕文字' : type === 'text' ? '範例文字' : type === 'gauge' ? 'HP' : undefined,
        imagePath: type === 'image' ? '' : undefined,
        iconIndex: type === 'icon' ? 16 : undefined,
        faceSource: type === 'face' ? 'party' : undefined,
        faceName: type === 'face' ? 'Actor1' : undefined,
        faceIndex: type === 'face' ? 0 : undefined,
        action: { type: 'none' },
        dataBinding:
          type === 'gauge'
            ? { source: 'actor_hp', partyIndex: 1 }
            : type === 'face'
            ? { source: 'actor_name', partyIndex: 1 }
            : { source: 'static' },
        listSource: type === 'list' ? 'custom' : undefined,
      };

      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId ? { ...p, nodes: [...p.nodes, newNode] } : p
      );

      return {
        ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
        selectedNodeId: newNodeId,
        selectedNodeIds: [newNodeId],
      };
    }),

  updateNode: (nodeId, updater) =>
    set((state) => {
      const pages = state.project.pages.map((p) => {
        if (p.id !== state.activePageId) return p;
        return {
          ...p,
          nodes: p.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
        };
      });
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  updateNodesBatch: (patches) =>
    set((state) => {
      const keys = Object.keys(patches);
      if (keys.length === 0) return state;
      const pages = state.project.pages.map((p) => {
        if (p.id !== state.activePageId) return p;
        return {
          ...p,
          nodes: p.nodes.map((n) => (patches[n.id] ? patches[n.id](n) : n)),
        };
      });
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  deleteNode: (nodeId) =>
    set((state) => {
      const activePage = state.project.pages.find((p) => p.id === state.activePageId);
      if (!activePage) return state;

      const toRemove = new Set<string>([nodeId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of activePage.nodes) {
          if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
            toRemove.add(n.id);
            changed = true;
          }
        }
      }

      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId ? { ...p, nodes: p.nodes.filter((n) => !toRemove.has(n.id)) } : p
      );
      const remaining = pages.find((p) => p.id === state.activePageId)?.nodes ?? [];

      return {
        ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
        selectedNodeId: toRemove.has(state.selectedNodeId ?? '') ? remaining[0]?.id ?? null : state.selectedNodeId,
      };
    }),

  duplicateNode: (nodeId) =>
    set((state) => {
      const activePage = state.project.pages.find((p) => p.id === state.activePageId);
      const target = activePage?.nodes.find((n) => n.id === nodeId);
      if (!activePage || !target) return state;

      const copyId = makeId(target.type);
      const clone: UINode = {
        ...structuredClone(target),
        id: copyId,
        name: `${target.name} (複製)`,
        layout: {
          ...target.layout,
          x: target.layout.x + 16,
          y: target.layout.y + 16,
        },
      };

      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId ? { ...p, nodes: [...p.nodes, clone] } : p
      );

      return {
        ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
        selectedNodeId: copyId,
      };
    }),

  reorderNodeZIndex: (nodeId, action) =>
    set((state) => {
      const activePage = state.project.pages.find((p) => p.id === state.activePageId);
      if (!activePage) return state;
      const nextMap = computeZIndexReorder(activePage.nodes, nodeId, action);
      if (Object.keys(nextMap).length === 0) return state;
      const changed = activePage.nodes.some((n) => nextMap[n.id] !== undefined && nextMap[n.id] !== n.zIndex);
      if (!changed) return state;

      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId
          ? {
              ...p,
              nodes: p.nodes.map((n) => (nextMap[n.id] !== undefined ? { ...n, zIndex: nextMap[n.id] } : n)),
            }
          : p
      );

      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  toggleNodeLock: (nodeId) =>
    set((state) => {
      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId
          ? { ...p, nodes: p.nodes.map((n) => (n.id === nodeId ? { ...n, locked: !n.locked } : n)) }
          : p
      );
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  toggleNodeEditorHidden: (nodeId) =>
    set((state) => {
      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId
          ? {
              ...p,
              nodes: p.nodes.map((n) =>
                n.id === nodeId ? { ...n, editorHidden: !n.editorHidden } : n
              ),
            }
          : p
      );
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  alignSelectedNodes: (mode) =>
    set((state) => {
      const activePage = state.project.pages.find((p) => p.id === state.activePageId);
      if (!activePage || state.selectedNodeIds.length < 2) return state;
      const layoutPatches = alignMultipleNodes(
        activePage.nodes,
        state.selectedNodeIds,
        state.resolution,
        mode
      );
      if (Object.keys(layoutPatches).length === 0) return state;
      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId
          ? {
              ...p,
              nodes: p.nodes.map((n) =>
                layoutPatches[n.id] ? { ...n, layout: { ...n.layout, ...layoutPatches[n.id] } } : n
              ),
            }
          : p
      );
      return commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() });
    }),

  copySelectedNodes: () => {
    const state = get();
    const activePage = state.project.pages.find((p) => p.id === state.activePageId);
    if (!activePage) return 0;
    const baseIds =
      state.selectedNodeIds.length > 0
        ? state.selectedNodeIds
        : state.selectedNodeId
        ? [state.selectedNodeId]
        : [];
    if (baseIds.length === 0) return 0;

    // Include descendants of any selected containers/windows
    const toCopy = new Set<string>(baseIds);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of activePage.nodes) {
        if (n.parentId && toCopy.has(n.parentId) && !toCopy.has(n.id)) {
          toCopy.add(n.id);
          changed = true;
        }
      }
    }
    const copies = activePage.nodes
      .filter((n) => toCopy.has(n.id))
      .map((n) => structuredClone(n));
    set({ clipboardNodes: copies });
    return copies.length;
  },

  pasteClipboardNodes: () => {
    const state = get();
    if (state.clipboardNodes.length === 0) return 0;
    const activePage = state.project.pages.find((p) => p.id === state.activePageId);
    if (!activePage) return 0;

    const idMap = new Map<string, string>();
    for (const src of state.clipboardNodes) {
      idMap.set(src.id, makeId(src.type));
    }

    const pasted: UINode[] = state.clipboardNodes.map((src) => {
      const mappedParent = src.parentId && idMap.has(src.parentId) ? idMap.get(src.parentId)! : null;
      const clone = structuredClone(src);
      clone.id = idMap.get(src.id)!;
      clone.parentId = mappedParent;
      clone.locked = false;
      if (mappedParent === null) {
        clone.layout = {
          ...clone.layout,
          x: clone.layout.x + 16,
          y: clone.layout.y + 16,
        };
      }
      return clone;
    });

    const pastedRootIds = pasted.filter((n) => n.parentId === null).map((n) => n.id);
    const nextSelectedIds = pastedRootIds.length > 0 ? pastedRootIds : pasted.map((n) => n.id);

    const pages = state.project.pages.map((p) =>
      p.id === state.activePageId ? { ...p, nodes: [...p.nodes, ...pasted] } : p
    );
    set({
      ...commitProjectUpdate(state, { ...state.project, pages, updatedAt: new Date().toISOString() }),
      selectedNodeIds: nextSelectedIds,
      selectedNodeId: nextSelectedIds[nextSelectedIds.length - 1] ?? null,
    });
    return pasted.length;
  },
}));
