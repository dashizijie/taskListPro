import { describe, expect, it } from "vitest";

import { filterTasks, type Task } from "../src/index.js";

const tasks: Task[] = [
  {
    id: "task-1",
    workspaceId: "ws-1",
    title: "Ship project plan",
    description: "Outline the scope and status",
    status: "todo",
    priority: "high",
    tags: ["planning", "web"],
    updatedAt: "2026-05-10T12:00:00.000Z"
  },
  {
    id: "task-2",
    workspaceId: "ws-1",
    title: "Review sync API",
    description: "Validate upload contract",
    status: "done",
    priority: "medium",
    tags: ["backend"],
    updatedAt: "2026-05-11T12:00:00.000Z",
    completedAt: "2026-05-11T13:00:00.000Z"
  },
  {
    id: "task-3",
    workspaceId: "ws-2",
    title: "Polish workspace filters",
    status: "in_progress",
    priority: "low",
    tags: ["frontend"],
    updatedAt: "2026-05-12T12:00:00.000Z"
  }
];

describe("filterTasks", () => {
  it("returns every task when no filters are provided", () => {
    expect(filterTasks(tasks, {})).toEqual(tasks);
  });

  it("matches search text across title, description, and tags case-insensitively", () => {
    expect(filterTasks(tasks, { searchText: "UPLOAD" })).toEqual([tasks[1]]);
    expect(filterTasks(tasks, { searchText: "web" })).toEqual([tasks[0]]);
  });

  it("filters by workspace, status, priority, and tag cumulatively", () => {
    expect(
      filterTasks(tasks, {
        workspaceId: "ws-1",
        statuses: ["todo"],
        priorities: ["high"],
        tags: ["planning"]
      })
    ).toEqual([tasks[0]]);
  });

  it("can include or exclude completed tasks", () => {
    expect(filterTasks(tasks, { includeCompleted: false })).toEqual([tasks[0], tasks[2]]);
    expect(filterTasks(tasks, { includeCompleted: true })).toEqual(tasks);
  });
});
