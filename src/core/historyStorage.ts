import type { MZUIProject } from '../types/schema';
import { validateProject } from './schemaValidator';

export const MAX_HISTORY = 50;
export const AUTOSAVE_STORAGE_KEY = 'mz-ui-studio-autosave-v1';

interface StoredAutosaveEnvelope {
  savedAt: string;
  project: MZUIProject;
}

export function saveAutosaveProject(project: MZUIProject): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const savedAt = new Date().toISOString();
    const payload: StoredAutosaveEnvelope = { savedAt, project };
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(payload));
    return savedAt;
  } catch {
    // Ignore storage quota or private-mode restrictions
    return null;
  }
}

export function loadAutosaveProject(): StoredAutosaveEnvelope | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const env = parsed as Partial<StoredAutosaveEnvelope>;
    if (!env.project || !validateProject(env.project).valid) return null;
    return {
      savedAt: typeof env.savedAt === 'string' ? env.savedAt : new Date().toISOString(),
      project: env.project,
    };
  } catch {
    return null;
  }
}

export function clearAutosaveProject(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
