import { isWorkspaceRole, type WorkspaceRole } from "@tasklist/core";

const DEFAULT_CLOUD_BASE_URL = import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:3000";

export interface WorkspaceRoleResponse {
  workspaceId: string;
  role: WorkspaceRole;
}

export async function fetchWorkspaceRole(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string
): Promise<WorkspaceRoleResponse> {
  const response = await fetch(`${baseUrl}/api/v1/workspace-role/${workspaceId}`);

  if (!response.ok) {
    throw new Error(`Workspace role request failed: ${response.status}`);
  }

  const payload = (await response.json()) as {
    workspaceId?: unknown;
    role?: unknown;
  };

  if (payload.workspaceId !== workspaceId || !isWorkspaceRole(payload.role)) {
    throw new Error("Invalid workspace role response");
  }

  return {
    workspaceId,
    role: payload.role
  };
}
