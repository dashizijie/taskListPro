import type { TaskRecord } from "@tasklist/core";
import type {
  SnapshotResponse,
  UpsertMessage,
  UpsertResponse
} from "@tasklist/sync";

const defaultBaseUrl =
  import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:8787";

export async function fetchWorkspaceSnapshot(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string
): Promise<SnapshotResponse> {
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

  return (await response.json()) as SnapshotResponse;
}

export async function pushTaskUpsert(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string,
  task: TaskRecord
): Promise<UpsertResponse> {
  const normalizedBaseUrl = new URL(baseUrl);
  normalizedBaseUrl.pathname = "/";
  const requestUrl = new URL("/api/v1/sync/upsert", normalizedBaseUrl);
  const message: UpsertMessage = {
    channel: "cloud",
    action: "upsert",
    workspaceId,
    entityType: "task",
    entityId: task.id,
    createdAt: new Date().toISOString(),
    payload: task
  };
  const response = await fetch(requestUrl.toString(), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      workspaceId,
      messages: [message]
    })
  });

  if (!response.ok) {
    throw new Error(`Upsert failed for ${task.id}`);
  }

  return (await response.json()) as UpsertResponse;
}
