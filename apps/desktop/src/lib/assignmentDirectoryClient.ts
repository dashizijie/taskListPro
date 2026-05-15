import type { AssignmentTarget, AssignmentTargetSource } from "@tasklist/core";

export function createAssignmentDirectoryClient(options: {
  baseUrl: string;
  source: AssignmentTargetSource;
  fetchImpl?: typeof fetch;
}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  return {
    async fetchTargets(workspaceId: string): Promise<AssignmentTarget[]> {
      const response = await fetchImpl(
        `${baseUrl}/api/v1/assignment-targets/${workspaceId}`
      );

      if (!response.ok) {
        throw new Error(`assignment target request failed: ${response.status}`);
      }

      const body = (await response.json()) as {
        workspaceId: string;
        targets: AssignmentTarget[];
      };

      return body.targets.map((target) => ({
        ...target,
        workspaceId,
        source: options.source
      }));
    }
  };
}
