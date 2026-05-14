export interface WorkspaceSnapshot {
  workspaceId: string;
  cursor: string;
  tasks: unknown[];
}

export async function fetchWorkspaceSnapshot(
  baseUrl: string,
  workspaceId: string
): Promise<WorkspaceSnapshot> {
  const normalizedBaseUrl = new URL(baseUrl);
  normalizedBaseUrl.pathname = "/";
  const requestUrl = new URL(
    `/api/v1/sync/snapshot/${encodeURIComponent(workspaceId)}`,
    normalizedBaseUrl
  );

  const response = await fetch(requestUrl.toString(), {
      headers: {
        accept: "application/json"
      }
    });

  if (!response.ok) {
    throw new Error(`Request failed for ${workspaceId}`);
  }

  return (await response.json()) as WorkspaceSnapshot;
}
