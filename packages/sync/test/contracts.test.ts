import { describe, expect, it } from "vitest";

import { type TaskRecord } from "@tasklist/core";
import {
  createSnapshotResponse,
  type SnapshotResponse,
  type SyncEnvelope,
  type UpsertMessage,
  type UpsertRequest,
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

  it("defines a narrower upsert message/request shape for the http upsert contract", () => {
    const message: UpsertMessage = {
      channel: "cloud",
      action: "upsert",
      workspaceId: "ws-1",
      entityType: "task",
      entityId: "task-1",
      createdAt: "2026-05-14T10:00:00.000Z",
      payload: task
    };

    const request: UpsertRequest = {
      workspaceId: "ws-1",
      messages: [message]
    };

    const response: UpsertResponse = {
      accepted: [message.entityId],
      cursor: "cursor-3"
    };

    expect(request.messages[0]?.payload).toEqual(task);
    expect(response).toEqual({
      accepted: ["task-1"],
      cursor: "cursor-3"
    });
  });

  it("supports non-upsert sync envelopes without forcing a full task payload", () => {
    const message: SyncEnvelope = {
      channel: "lan",
      action: "presence",
      workspaceId: "ws-1",
      entityType: "task",
      entityId: "presence-user-1",
      createdAt: "2026-05-14T10:00:00.000Z",
      payload: {
        assigneeId: "user-1"
      }
    };

    expect(message.action).toBe("presence");
    expect(message.payload).toEqual({
      assigneeId: "user-1"
    });
  });
});
