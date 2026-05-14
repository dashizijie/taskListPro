import { describe, expect, it } from "vitest";

import { type TaskRecord } from "@tasklist/core";
import {
  createSnapshotResponse,
  type SnapshotResponse,
  type SyncEnvelope,
  type UpsertResponse
} from "../src/index.js";

const task: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-1",
  title: "Ship contracts",
  priority: "A",
  status: "todo",
  pinned: false,
  sortIndex: 10,
  assigneeId: "user-1",
  assigneeName: "Alex",
  versionId: "v1",
  versionName: "Launch",
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T10:00:00.000Z"
};

describe("createSnapshotResponse", () => {
  it("builds a flat snapshot response from task records", () => {
    const response = createSnapshotResponse("ws-1", [task], "cursor-2");

    expect(response).toEqual<SnapshotResponse>({
      workspaceId: "ws-1",
      cursor: "cursor-2",
      tasks: [task]
    });
  });

  it("defines sync envelopes and flat upsert responses with the planned shape", () => {
    const message: SyncEnvelope = {
      channel: "cloud",
      action: "upsert",
      workspaceId: "ws-1",
      entityType: "task",
      entityId: "task-1",
      createdAt: "2026-05-14T10:00:00.000Z",
      payload: task
    };

    const response: UpsertResponse = {
      accepted: [message.entityId],
      cursor: "cursor-3"
    };

    expect(message.payload).toEqual(task);
    expect(response).toEqual({
      accepted: ["task-1"],
      cursor: "cursor-3"
    });
  });
});
