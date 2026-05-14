import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";
import type { UpsertMessage, UpsertRequest } from "@tasklist/sync";

import { createDesktopDatabase, createMemorySqlExecutor } from "./database";
import { createSyncEngine } from "./syncEngine";

const localTask: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-desktop",
  title: "Local task",
  priority: "C",
  status: "todo",
  pinned: false,
  sortIndex: 10,
  assigneeId: "me",
  assigneeName: "Me",
  versionId: null,
  versionName: null,
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T13:00:00.000Z"
};

describe("syncEngine", () => {
  it("pushes dirty tasks, clears dirty flags, and stores the returned cursor", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });
    const events: string[] = [];
    const pushDirtyTasks = vi.fn().mockImplementation(async (request: UpsertRequest) => {
      events.push(`push:${request.messages.map((message) => message.entityId).join(",")}`);

      return {
        accepted: ["task-1"],
        cursor: "ws-desktop:1"
      };
    });
    const fetchSnapshot = vi.fn().mockImplementation(async () => {
      events.push("snapshot");

      return {
        workspaceId: "ws-desktop",
        cursor: "ws-desktop:2",
        tasks: [localTask]
      };
    });

    const engine = createSyncEngine({
      database,
      fetchSnapshot,
      pushDirtyTasks,
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(events).toEqual(["push:task-1", "snapshot"]);
    expect(pushDirtyTasks).toHaveBeenCalledWith({
      workspaceId: "ws-desktop",
      messages: [
        {
          channel: "cloud",
          action: "upsert",
          workspaceId: "ws-desktop",
          entityType: "task",
          entityId: "task-1",
          createdAt: "2026-05-14T13:10:00.000Z",
          payload: localTask
        } satisfies UpsertMessage
      ]
    });
    expect(result.tasks[0]?.dirty).toBe(false);
    expect(result.syncState.lastCursor).toBe("ws-desktop:2");
    expect(result.syncState.lastSuccessfulChannel).toBe("CLOUD");
  });

  it("keeps the newest updatedAt version when snapshot and local rows conflict", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: false, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn().mockResolvedValue({
        workspaceId: "ws-desktop",
        cursor: "ws-desktop:5",
        tasks: [
          {
            ...localTask,
            title: "Cloud newer title",
            updatedAt: "2026-05-14T13:15:00.000Z"
          }
        ]
      }),
      pushDirtyTasks: vi.fn().mockResolvedValue({
        accepted: [],
        cursor: "ws-desktop:4"
      }),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.title).toBe("Cloud newer title");
  });

  it("adds cloud-only rows as clean tasks and sorts the merged result by sortIndex", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: false, lastSyncedAt: null });

    const cloudTask: TaskRecord = {
      ...localTask,
      id: "task-2",
      title: "Cloud only task",
      sortIndex: 5,
      updatedAt: "2026-05-14T13:05:00.000Z"
    };

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn().mockResolvedValue({
        workspaceId: "ws-desktop",
        cursor: "ws-desktop:6",
        tasks: [cloudTask]
      }),
      pushDirtyTasks: vi.fn().mockResolvedValue({
        accepted: [],
        cursor: "ws-desktop:5"
      }),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks.map((task) => task.id)).toEqual(["task-2", "task-1"]);
    expect(result.tasks[0]).toMatchObject({
      id: "task-2",
      dirty: false
    });
  });

  it("preserves dirty local tasks when Cloud upsert fails", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn(),
      pushDirtyTasks: vi.fn().mockRejectedValue(new Error("offline")),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.dirty).toBe(true);
    expect(result.syncState.lastSyncError).toBe("offline");
  });

  it("keeps the upsert cursor when snapshot fails after a successful push", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn().mockRejectedValue(new Error("snapshot offline")),
      pushDirtyTasks: vi.fn().mockResolvedValue({
        accepted: ["task-1"],
        cursor: "ws-desktop:7"
      }),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.dirty).toBe(false);
    expect(result.syncState.lastCursor).toBe("ws-desktop:7");
    expect(result.syncState.lastSyncError).toBe("snapshot offline");
  });
});
