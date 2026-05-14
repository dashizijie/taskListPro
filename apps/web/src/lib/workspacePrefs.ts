export interface WorkspacePrefs {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
}

export const DEFAULT_WORKSPACE_PREFS: WorkspacePrefs = {
  onlyMine: false,
  search: "",
  versionId: null
};

const STORAGE_PREFIX = "tasklist.web.workspacePrefs";

export function readWorkspacePrefs(workspaceId: string): WorkspacePrefs {
  const rawValue = localStorage.getItem(getStorageKey(workspaceId));

  if (!rawValue) {
    return DEFAULT_WORKSPACE_PREFS;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<WorkspacePrefs>;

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

export function writeWorkspacePrefs(
  workspaceId: string,
  prefs: WorkspacePrefs
): void {
  localStorage.setItem(getStorageKey(workspaceId), JSON.stringify(prefs));
}

function getStorageKey(workspaceId: string): string {
  return `${STORAGE_PREFIX}:${workspaceId}`;
}
