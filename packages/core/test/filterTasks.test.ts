import { describe, expect, it } from "vitest";

import { filterTasks, type TaskRecord } from "../src/index.js";

const tasks: TaskRecord[] = [
  {
    id: "task-1",
    workspaceId: "ws-1",
    title: "Ship project plan",
    priority: "high",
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
    status: "done",
    priority: "medium",
    pinned: false,
    sortIndex: 20,
    assigneeId: "user-2",
    assigneeName: "Sam",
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
    status: "in_progress",
    priority: "low",
    pinned: false,
    sortIndex: 30,
    assigneeId: "user-1",
    assigneeName: "Alex",
    versionId: "v2",
    versionName: "Backlog",
    attachmentCount: 1,
    hasAlert: false,
    updatedAt: "2026-05-12T12:00:00.000Z"
  }
];

describe("filterTasks", () => {
  it("returns every task when no filters are provided", () => {
    expect(filterTasks(tasks, {})).toEqual(tasks);
  });

  it("matches search across title, assignee name, and version name case-insensitively", () => {
    expect(filterTasks(tasks, { search: "alex" })).toEqual([tasks[0], tasks[2]]);
    expect(filterTasks(tasks, { search: "launch" })).toEqual([tasks[0]]);
  });

  it("filters by workspace and version id cumulatively", () => {
    expect(
      filterTasks(tasks, {
        workspaceId: "ws-1",
        versionId: "v2"
      })
    ).toEqual([tasks[1]]);
  });

  it("supports onlyMine using currentAssigneeId", () => {
    expect(filterTasks(tasks, { onlyMine: true, currentAssigneeId: "user-1" })).toEqual([
      tasks[0],
      tasks[2]
    ]);
  });

  it("does not filter by assignee when onlyMine is false", () => {
    expect(filterTasks(tasks, { onlyMine: false, currentAssigneeId: "user-1" })).toEqual(
      tasks
    );
  });

  it("returns no tasks for onlyMine when there is no current assignee id", () => {
    expect(filterTasks(tasks, { onlyMine: true })).toEqual([]);
  });
});
