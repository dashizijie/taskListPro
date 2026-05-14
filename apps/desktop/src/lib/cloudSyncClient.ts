import type {
  SnapshotResponse,
  UpsertRequest,
  UpsertResponse
} from "@tasklist/sync";

const DEFAULT_BASE_URL = "http://localhost:3000";

export async function fetchSnapshot(
  workspaceId: string,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<SnapshotResponse> {
  const baseUrl = options?.baseUrl ?? DEFAULT_BASE_URL;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const response = await fetchImpl(`${baseUrl}/api/v1/sync/snapshot/${workspaceId}`);

  if (!response.ok) {
    throw new Error(`snapshot failed: ${response.status}`);
  }

  return response.json() as Promise<SnapshotResponse>;
}

export async function pushDirtyTasks(
  request: UpsertRequest,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<UpsertResponse> {
  const baseUrl = options?.baseUrl ?? DEFAULT_BASE_URL;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const response = await fetchImpl(`${baseUrl}/api/v1/sync/upsert`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(request)
  });

  if (!response.ok) {
    throw new Error(`upsert failed: ${response.status}`);
  }

  return response.json() as Promise<UpsertResponse>;
}
