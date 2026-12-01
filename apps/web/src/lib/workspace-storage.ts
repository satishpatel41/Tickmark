import { parseWorkspaceState, type WorkspaceState } from '@tickmark/domain';

export const STORAGE_KEY = 'tickmark.workspace';

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem'>;

/** Never throws: storage may be blocked, full, or hold corrupt/old data. */
export function loadWorkspace(storage: ReadStorage | null): WorkspaceState {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return parseWorkspaceState(raw ? JSON.parse(raw) : null);
  } catch {
    return parseWorkspaceState(null);
  }
}

export function saveWorkspace(storage: WriteStorage | null, state: WorkspaceState): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return !!storage;
  } catch {
    return false;
  }
}

export function safeLocalStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
