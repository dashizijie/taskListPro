export interface WorkbenchPrefs {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
}

export type WorkspacePrefs = WorkbenchPrefs;

export const DEFAULT_WORKSPACE_PREFS: WorkbenchPrefs = {
  onlyMine: false,
  search: "",
  versionId: null
};

const STORAGE_PREFIX = "tasklist.web.workspacePrefs";

export function loadWorkbenchPrefs(workspaceId: string): WorkbenchPrefs {
  const rawValue = localStorage.getItem(getStorageKey(workspaceId));

  if (!rawValue) {
    return DEFAULT_WORKSPACE_PREFS;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<WorkbenchPrefs>;

    return {
      onlyMine: parsed.onlyMine ?? DEFAULT_WORKSPACE_PREFS.onlyMine,
      search: typeof parsed.search === "string" ? parsed.search : DEFAULT_WORKSPACE_PREFS.search,
      versionId:
        parsed.versionId === null || typeof parsed.versionId === "string"
          ? parsed.versionId
          : DEFAULT_WORKSPACE_PREFS.versionId
    };
  } catch {
    return DEFAULT_WORKSPACE_PREFS;
  }
}

export function saveWorkbenchPrefs(
  workspaceId: string,
  prefs: WorkbenchPrefs
): void {
  localStorage.setItem(getStorageKey(workspaceId), JSON.stringify(prefs));
}

export const readWorkspacePrefs = loadWorkbenchPrefs;

export const writeWorkspacePrefs = saveWorkbenchPrefs;

function getStorageKey(workspaceId: string): string {
  return `${STORAGE_PREFIX}:${workspaceId}`;
}
