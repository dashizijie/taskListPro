import { describe, expect, it } from "vitest";

import { filterTasks, type TaskRecord } from "../src/index.js";

const tasks: TaskRecord[] = [
  {
    id: "task-1",
    workspaceId: "ws-1",
    title: "Ship project plan",
    priority: "A",
    status: "todo",
    pinned: true,
    sortIndex: 10,
    assigneeId: "user-1",
    assigneeName: "Alex",
    versionId: "v1",
    versionName: "Launch",
    attachmentCount: 2,
    hasAlert: false,
    updatedAt: "2026-05-10T12:00:00.000Z"
  },
  {
    id: "task-2",
    workspaceId: "ws-1",
    title: "Review sync API",
    status: "accepted",
    priority: "B",
    pinned: false,
    sortIndex: 20,
    assigneeId: null,
    assigneeName: null,
    versionId: "v2",
    versionName: "Backlog",
    attachmentCount: 0,
    hasAlert: true,
    updatedAt: "2026-05-11T12:00:00.000Z"
  },
  {
    id: "task-3",
    workspaceId: "ws-2",
    title: "Polish workspace filters",
    status: "doing",
    priority: "C",
    pinned: false,
    sortIndex: 30,
    assigneeId: "user-1",
    assigneeName: "Alex",
    versionId: null,
    versionName: null,
    attachmentCount: 1,
    hasAlert: false,
    updatedAt: "2026-05-12T12:00:00.000Z"
  }
];

describe("filterTasks", () => {
  it("returns every task when no filters are provided", () => {
    expect(
      filterTasks(tasks, {
        onlyMine: false,
        search: "",
        versionId: null,
        currentAssigneeId: null
      })
    ).toEqual(tasks);
  });

  it("matches search against title only case-insensitively", () => {
    expect(
      filterTasks(tasks, {
        onlyMine: false,
        search: "sync",
        versionId: null,
        currentAssigneeId: null
      })
    ).toEqual([tasks[1]]);

    expect(
      filterTasks(tasks, {
        onlyMine: false,
        search: "alex",
        versionId: null,
        currentAssigneeId: null
      })
    ).toEqual([]);
  });

  it("filters by version id equality", () => {
    expect(
      filterTasks(tasks, {
        onlyMine: false,
        search: "",
        versionId: "v2",
        currentAssigneeId: null
      })
    ).toEqual([tasks[1]]);
  });

  it("supports onlyMine using currentAssigneeId", () => {
    expect(
      filterTasks(tasks, {
        onlyMine: true,
        search: "",
        versionId: null,
        currentAssigneeId: "user-1"
      })
    ).toEqual([tasks[0], tasks[2]]);
  });

  it("returns no tasks for onlyMine when there is no current assignee id", () => {
    expect(
      filterTasks(tasks, {
        onlyMine: true,
        search: "",
        versionId: null,
        currentAssigneeId: null
      })
    ).toEqual([]);
  });
});
