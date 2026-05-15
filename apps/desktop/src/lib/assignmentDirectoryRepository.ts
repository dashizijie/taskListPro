import type { AssignmentTarget } from "@tasklist/core";

import type { DesktopDatabase } from "./database";

export function createAssignmentDirectoryRepository(deps: {
  database: DesktopDatabase;
  fetchTargets: (workspaceId: string) => Promise<AssignmentTarget[]>;
}) {
  return {
    async loadCached(workspaceId: string) {
      return deps.database.listAssignmentTargets(workspaceId);
    },
    async refresh(workspaceId: string): Promise<{
      state: "idle" | "stale";
      targets: AssignmentTarget[];
    }> {
      let targets: AssignmentTarget[];

      try {
        targets = await deps.fetchTargets(workspaceId);
      } catch {
        return {
          state: "stale",
          targets: await deps.database.listAssignmentTargets(workspaceId)
        };
      }

      await deps.database.replaceAssignmentTargets(workspaceId, targets);

      return {
        state: "idle",
        targets: await deps.database.listAssignmentTargets(workspaceId)
      };
    }
  };
}
