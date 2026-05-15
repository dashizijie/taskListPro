import type { AssignmentTarget } from "@tasklist/core";

const defaultBaseUrl =
  import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:8787";

export async function fetchAssignmentTargets(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string
): Promise<AssignmentTarget[]> {
  const normalizedBaseUrl = new URL(baseUrl);
  normalizedBaseUrl.pathname = "/";
  const requestUrl = new URL(
    `/api/v1/assignment-targets/${encodeURIComponent(workspaceId)}`,
    normalizedBaseUrl
  );

  const response = await fetch(requestUrl.toString(), {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Assignment directory failed for ${workspaceId}`);
  }

  const body = (await response.json()) as {
    workspaceId: string;
    targets: AssignmentTarget[];
  };

  return body.targets;
}
