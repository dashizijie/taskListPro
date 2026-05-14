import { describe, expect, it } from "vitest";

import { type Task, type TaskUpsert } from "@tasklist/core";
import {
  createSnapshotResponse,
  type SyncSnapshotResponse
} from "../src/index.js";

const task: Task = {
  id: "task-1",
  workspaceId: "ws-1",
  title: "Ship contracts",
  status: "todo",
  priority: "high",
  tags: ["sync"],
  updatedAt: "2026-05-14T10:00:00.000Z"
};

describe("createSnapshotResponse", () => {
  it("builds a stable snapshot response from task records", () => {
    const response = createSnapshotResponse("ws-1", [task]);

    expect(response).toEqual<SyncSnapshotResponse>({
      workspaceId: "ws-1",
      tasks: [task],
      serverTime: "2026-05-14T10:00:00.000Z"
    });
  });

  it("uses the newest updatedAt value from upserts when tasks are present", () => {
    const newerTask = {
      ...task,
      id: "task-2",
      updatedAt: "2026-05-14T11:30:00.000Z"
    } satisfies TaskUpsert;

    expect(createSnapshotResponse("ws-1", [task, newerTask]).serverTime).toBe(
      "2026-05-14T11:30:00.000Z"
    );
  });
});
