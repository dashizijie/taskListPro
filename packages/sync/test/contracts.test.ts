import { describe, expect, it } from "vitest";

import { type TaskRecord, type TaskRecordUpsert } from "@tasklist/core";
import {
  createUpsertResponse,
  createSnapshotResponse,
  type CloudTransportEnvelope,
  type SyncSnapshotResponse
} from "../src/index.js";

const task: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-1",
  title: "Ship contracts",
  priority: "high",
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
  it("builds a cloud transport snapshot response from task records", () => {
    const response = createSnapshotResponse("ws-1", [task]);

    expect(response).toEqual<SyncSnapshotResponse>({
      transport: {
        kind: "http",
        version: 1
      },
      snapshot: {
        workspaceId: "ws-1",
        tasks: [task],
        serverTime: "2026-05-14T10:00:00.000Z"
      }
    });
  });

  it("uses the newest updatedAt value from upserts when tasks are present", () => {
    const newerTask = {
      ...task,
      id: "task-2",
      updatedAt: "2026-05-14T11:30:00.000Z"
    } satisfies TaskRecordUpsert;

    expect(createSnapshotResponse("ws-1", [task, newerTask]).snapshot.serverTime).toBe(
      "2026-05-14T11:30:00.000Z"
    );
  });

  it("exposes an extensible transport envelope", () => {
    const response = createSnapshotResponse("ws-1", [task]);

    expect(response.transport).toEqual<CloudTransportEnvelope>({
      kind: "http",
      version: 1
    });
  });

  it("wraps upsert responses in the same cloud transport shape", () => {
    expect(createUpsertResponse("ws-1", 2)).toEqual({
      transport: {
        kind: "http",
        version: 1
      },
      result: {
        workspaceId: "ws-1",
        accepted: 2
      }
    });
  });
});
