import {
  isWorkspaceSummary,
  isWorkspaceVersion,
  type WorkspaceSummary,
  type WorkspaceVersion
} from "@tasklist/core";

const DEFAULT_CLOUD_BASE_URL =
  import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:3000";

interface CreateWorkspaceInput {
  createdByName: string;
  name: string;
}

export async function fetchWorkspaces(
  baseUrl = DEFAULT_CLOUD_BASE_URL
): Promise<WorkspaceSummary[]> {
  const response = await fetch(`${baseUrl}/api/v1/workspaces`);

  if (!response.ok) {
    throw new Error(`Workspace list request failed: ${response.status}`);
  }

  const payload = (await response.json()) as { workspaces?: unknown };

  if (
    !Array.isArray(payload.workspaces) ||
    !payload.workspaces.every(isWorkspaceSummary)
  ) {
    throw new Error("Invalid workspace list response");
  }

  return payload.workspaces;
}

export async function createWorkspace(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  input: CreateWorkspaceInput
): Promise<WorkspaceSummary> {
  return requestWorkspace(`${baseUrl}/api/v1/workspaces`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function renameWorkspace(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string,
  name: string
): Promise<WorkspaceSummary> {
  return requestWorkspace(`${baseUrl}/api/v1/workspaces/${workspaceId}`, {
    method: "PATCH",
    body: JSON.stringify({ name })
  });
}

export async function fetchWorkspaceVersions(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string
): Promise<WorkspaceVersion[]> {
  const response = await fetch(
    `${baseUrl}/api/v1/workspaces/${workspaceId}/versions`
  );

  if (!response.ok) {
    throw new Error(`Workspace versions request failed: ${response.status}`);
  }

  const payload = (await response.json()) as {
    versions?: unknown;
    workspaceId?: unknown;
  };

  if (
    payload.workspaceId !== workspaceId ||
    !Array.isArray(payload.versions) ||
    !payload.versions.every(isWorkspaceVersion)
  ) {
    throw new Error("Invalid workspace versions response");
  }

  return payload.versions;
}

export async function createWorkspaceVersion(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string,
  name: string
): Promise<WorkspaceVersion> {
  return requestWorkspaceVersion(
    `${baseUrl}/api/v1/workspaces/${workspaceId}/versions`,
    {
      method: "POST",
      body: JSON.stringify({ name })
    }
  );
}

export async function renameWorkspaceVersion(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string,
  versionId: string,
  name: string
): Promise<WorkspaceVersion> {
  return requestWorkspaceVersion(
    `${baseUrl}/api/v1/workspaces/${workspaceId}/versions/${versionId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ name })
    }
  );
}

export async function archiveWorkspaceVersion(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string,
  versionId: string
): Promise<WorkspaceVersion> {
  return requestWorkspaceVersion(
    `${baseUrl}/api/v1/workspaces/${workspaceId}/versions/${versionId}/archive`,
    {
      method: "POST"
    }
  );
}

async function requestWorkspace(
  url: string,
  init: RequestInit
): Promise<WorkspaceSummary> {
  const response = await fetch(url, withJsonHeaders(init));

  if (!response.ok) {
    throw new Error(`Workspace request failed: ${response.status}`);
  }

  const payload = (await response.json()) as { workspace?: unknown };

  if (!isWorkspaceSummary(payload.workspace)) {
    throw new Error("Invalid workspace response");
  }

  return payload.workspace;
}

async function requestWorkspaceVersion(
  url: string,
  init: RequestInit
): Promise<WorkspaceVersion> {
  const response = await fetch(url, withJsonHeaders(init));

  if (!response.ok) {
    throw new Error(`Workspace version request failed: ${response.status}`);
  }

  const payload = (await response.json()) as { version?: unknown };

  if (!isWorkspaceVersion(payload.version)) {
    throw new Error("Invalid workspace version response");
  }

  return payload.version;
}

function withJsonHeaders(init: RequestInit): RequestInit {
  return {
    ...init,
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...init.headers
    }
  };
}
