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
    const firstTaskId = initialWorkbenchState.tasks[0]?.id;

    expect(firstTaskId).toBeDefined();

    const next = workbenchReducer(initialWorkbenchState, {
      type: "task/select",
      taskId: firstTaskId ?? ""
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
