import { create } from 'zustand';
import { createDefaultLayout, createDefaultPages, createDefaultProject, createDefaultStyle } from '../core/defaultTemplates';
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
  viewMode: StudioViewMode;
  resolution: ResolutionPreset;
  locale: StudioLocale;
  snapEnabled: boolean;
  importModalOpen: boolean;
  themeModalOpen: boolean;
  simulatorOpen: boolean;
  exportModalOpen: boolean;

  setViewMode: (mode: StudioViewMode) => void;
  setResolution: (res: ResolutionPreset) => void;
  setLocale: (locale: StudioLocale) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setActivePage: (pageId: string) => void;
  selectNode: (nodeId: string | null) => void;
  setImportModalOpen: (open: boolean) => void;
  setThemeModalOpen: (open: boolean) => void;
  setSimulatorOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;

  setProjectName: (name: string) => void;
  setMZData: (data: ImportedMZProjectData) => void;
  loadProjectJson: (rawJson: string) => { ok: boolean; error?: string };
  exportProjectJson: () => string;

  addCustomPage: (name: string, moduleGroup: UIModuleGroup, isPopup?: boolean) => void;
  deleteCustomPage: (pageId: string) => void;
  resetActivePageTemplate: () => void;
  applyTheme: (theme: UIThemePreset, scope: 'page' | 'project') => void;

  addNode: (type: UINodeType, parentId?: string | null) => void;
  updateNode: (nodeId: string, updater: (node: UINode) => UINode) => void;
  deleteNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => void;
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
  gauge: '數值進度條',
  list: '捲動清單',
};

const initialProject = createDefaultProject();

export const useStudioStore = create<StudioState>((set, get) => ({
  project: initialProject,
  mzData: createSampleMZProjectData(),
  activePageId: initialProject.pages[0].id,
  selectedNodeId: initialProject.pages[0].nodes[0]?.id ?? null,
  viewMode: 'canvas',
  resolution: initialProject.targetResolution,
  locale: resolveInitialLocale(),
  snapEnabled: true,
  importModalOpen: false,
  themeModalOpen: false,
  simulatorOpen: false,
  exportModalOpen: false,

  setViewMode: (viewMode) => set({ viewMode }),
  setLocale: (locale) => {
    persistLocale(locale);
    set({ locale });
  },
  setResolution: (resolution) =>
    set((state) => ({
      resolution,
      project: { ...state.project, targetResolution: resolution, updatedAt: new Date().toISOString() },
    })),
  setSnapEnabled: (snapEnabled) => set({ snapEnabled }),

  setActivePage: (activePageId) =>
    set((state) => {
      const target = state.project.pages.find((p) => p.id === activePageId);
      return {
        activePageId,
        selectedNodeId: target?.nodes[0]?.id ?? null,
      };
    }),

  selectNode: (selectedNodeId) => set({ selectedNodeId }),
  setImportModalOpen: (importModalOpen) => set({ importModalOpen }),
  setThemeModalOpen: (themeModalOpen) => set({ themeModalOpen }),
  setSimulatorOpen: (simulatorOpen) => set({ simulatorOpen }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),

  setProjectName: (name) =>
    set((state) => ({
      project: { ...state.project, name, updatedAt: new Date().toISOString() },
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
      set({
        project: proj,
        activePageId: proj.pages[0].id,
        selectedNodeId: proj.pages[0].nodes[0]?.id ?? null,
        resolution: proj.targetResolution,
      });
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
      project: {
        ...state.project,
        updatedAt: new Date().toISOString(),
        pages: [...state.project.pages, newPage],
      },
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
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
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
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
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
      return {
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
      };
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
          width: type === 'button' ? 180 : type === 'text' ? 200 : type === 'gauge' ? 200 : 280,
          height: type === 'button' ? 42 : type === 'text' ? 32 : type === 'gauge' ? 24 : 160,
          flexDirection: type === 'container' || type === 'window' ? 'column' : 'none',
        }),
        style: createDefaultStyle({
          borderStyle: type === 'text' || type === 'container' ? 'none' : type === 'button' ? 'rounded-solid' : 'windowskin',
          backgroundColor: type === 'text' || type === 'container' ? 'transparent' : type === 'button' ? '#232c47' : '#1a2035',
          textAlign: type === 'button' ? 'center' : 'left',
          gaugeColor1: type === 'gauge' ? '#e08040' : undefined,
          gaugeColor2: type === 'gauge' ? '#f0c040' : undefined,
        }),
        text: type === 'button' ? '按鈕文字' : type === 'text' ? '範例文字' : type === 'gauge' ? 'HP' : undefined,
        action: { type: 'none' },
        dataBinding: type === 'gauge' ? { source: 'actor_hp', partyIndex: 1 } : { source: 'static' },
        listSource: type === 'list' ? 'custom' : undefined,
      };

      const pages = state.project.pages.map((p) =>
        p.id === state.activePageId ? { ...p, nodes: [...p.nodes, newNode] } : p
      );

      return {
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
        selectedNodeId: newNodeId,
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
      return {
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
      };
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
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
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
        project: { ...state.project, pages, updatedAt: new Date().toISOString() },
        selectedNodeId: copyId,
      };
    }),
}));
