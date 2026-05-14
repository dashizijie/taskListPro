import { describe, expect, it } from "vitest";

import {
  initialWorkbenchState,
  workbenchReducer
} from "./workbenchReducer";

describe("workbenchReducer", () => {
  it("creates a new task at the top of the list", () => {
    const next = workbenchReducer(initialWorkbenchState, {
      type: "task/create",
      title: "Write design review summary"
    });
    const createdTask = next.tasks[0];

    expect(createdTask).toBeDefined();
    expect(createdTask?.title).toBe("Write design review summary");
    expect(createdTask?.priority).toBe("C");
    expect(createdTask?.status).toBe("todo");
  });

  it("selects a task without opening the drawer", () => {
    const stateWithTask = {
      ...initialWorkbenchState,
      tasks: [
        {
          id: "task-1",
          workspaceId: "ws-desktop",
          title: "Reducer task",
          priority: "C" as const,
          status: "todo" as const,
          pinned: false,
          sortIndex: 0,
          assigneeId: "me",
          assigneeName: "Me",
          versionId: null,
          versionName: null,
          attachmentCount: 0,
          hasAlert: false,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }
      ]
    };
    const firstTaskId = stateWithTask.tasks[0]?.id ?? "";

    const next = workbenchReducer(stateWithTask, {
      type: "task/select",
      taskId: firstTaskId
    });

    expect(next.selectedTaskId).toBe(firstTaskId);
    expect(next.drawerOpen).toBe(false);
  });

  it("toggles the only-mine workspace filter", () => {
    const next = workbenchReducer(initialWorkbenchState, {
      type: "filter/toggleOnlyMine",
      value: true
    });

    expect(next.onlyMine).toBe(true);
  });
});
