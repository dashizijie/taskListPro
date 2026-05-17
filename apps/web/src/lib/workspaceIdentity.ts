export interface LocalWorkspaceIdentity {
  adminWorkspaceIds: string[];
  currentMemberName: string | null;
  currentWorkspaceId: string | null;
}

export const DEFAULT_WORKSPACE_IDENTITY: LocalWorkspaceIdentity = {
  adminWorkspaceIds: [],
  currentMemberName: null,
  currentWorkspaceId: null
};

const STORAGE_KEY = "tasklist.web.workspaceIdentity";

export function loadWorkspaceIdentity(): LocalWorkspaceIdentity {
  const rawValue = localStorage.getItem(STORAGE_KEY);

  if (!rawValue) {
    return DEFAULT_WORKSPACE_IDENTITY;
  }

  try {
    return normalizeWorkspaceIdentity(JSON.parse(rawValue));
  } catch {
    return DEFAULT_WORKSPACE_IDENTITY;
  }
}

export function saveWorkspaceIdentity(identity: LocalWorkspaceIdentity): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeWorkspaceIdentity(identity)));
}

export function addAdminWorkspaceId(workspaceId: string): LocalWorkspaceIdentity {
  const currentIdentity = loadWorkspaceIdentity();

  if (currentIdentity.adminWorkspaceIds.includes(workspaceId)) {
    return currentIdentity;
  }

  const nextIdentity = {
    ...currentIdentity,
    adminWorkspaceIds: [...currentIdentity.adminWorkspaceIds, workspaceId]
  };
  saveWorkspaceIdentity(nextIdentity);

  return nextIdentity;
}

function normalizeWorkspaceIdentity(value: unknown): LocalWorkspaceIdentity {
  if (typeof value !== "object" || value === null) {
    return DEFAULT_WORKSPACE_IDENTITY;
  }

  const candidate = value as Partial<LocalWorkspaceIdentity>;

  return {
    currentWorkspaceId:
      typeof candidate.currentWorkspaceId === "string"
        ? candidate.currentWorkspaceId
        : null,
    currentMemberName:
      typeof candidate.currentMemberName === "string"
        ? candidate.currentMemberName
        : null,
    adminWorkspaceIds: Array.isArray(candidate.adminWorkspaceIds)
      ? candidate.adminWorkspaceIds.filter(
          (workspaceId): workspaceId is string => typeof workspaceId === "string"
        )
      : []
  };
}
