import type { TaskRecord } from "@tasklist/core";
import type {
  SnapshotResponse,
  SyncEnvelope,
  UpsertResponse
} from "@tasklist/sync";

const DEFAULT_CLOUD_BASE_URL =
  import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:8787";

export async function fetchWorkspaceSnapshot(
  baseUrl: string | undefined,
  workspaceId: string
): Promise<SnapshotResponse> {
  const normalizedBaseUrl = new URL(baseUrl ?? DEFAULT_CLOUD_BASE_URL);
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
  baseUrl: string | undefined,
  task: TaskRecord,
  messages: SyncEnvelope[]
): Promise<UpsertResponse> {
  const normalizedBaseUrl = new URL(baseUrl ?? DEFAULT_CLOUD_BASE_URL);
  normalizedBaseUrl.pathname = "/";
  const requestUrl = new URL("/api/v1/sync/upsert", normalizedBaseUrl);
  const upsertMessages = messages.filter(
    (message): message is Extract<SyncEnvelope, { action: "upsert" }> =>
      message.action === "upsert"
  );
  const workspaceId = upsertMessages[0]?.workspaceId ?? task.workspaceId;
  const response = await fetch(requestUrl.toString(), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      workspaceId,
      messages: upsertMessages
    })
  });

  if (!response.ok) {
    throw new Error(`Upsert failed for ${task.id}`);
  }

  return (await response.json()) as UpsertResponse;
}
