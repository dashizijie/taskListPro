import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";
import type { UpsertMessage, UpsertRequest } from "@tasklist/sync";

import { createDesktopDatabase, createMemorySqlExecutor } from "./database";
import { createSyncEngine } from "./syncEngine";

const localTask: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-desktop",
  title: "本地任务",
  priority: "C",
  status: "todo",
  pinned: false,
  sortIndex: 10,
  assigneeId: "me",
  assigneeName: "当前账号",
  versionId: null,
  versionName: null,
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T13:00:00.000Z"
};

describe("syncEngine", () => {
  it("pushes dirty tasks with the configured transport channel and stores LAN sync state", async () => {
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

    const transport = {
      channel: "lan" as const,
      fetchSnapshot,
      pushDirtyTasks
    };

    const engine = createSyncEngine({
      database,
      transport,
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(events).toEqual(["push:task-1", "snapshot"]);
    expect(pushDirtyTasks).toHaveBeenCalledWith({
      workspaceId: "ws-desktop",
      messages: [
        {
          channel: "lan",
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
    expect(result.syncState.lastSuccessfulChannel).toBe("LAN");

    expect(await database.readSyncState("ws-desktop")).toEqual({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T13:10:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "LAN"
    });
  });

  it("keeps the newest updatedAt version when snapshot and local rows conflict", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: false, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      transport: {
        channel: "cloud",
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
        })
      },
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
      title: "仅云端任务",
      sortIndex: 5,
      updatedAt: "2026-05-14T13:05:00.000Z"
    };

    const engine = createSyncEngine({
      database,
      transport: {
        channel: "cloud",
        fetchSnapshot: vi.fn().mockResolvedValue({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:6",
          tasks: [cloudTask]
        }),
        pushDirtyTasks: vi.fn().mockResolvedValue({
          accepted: [],
          cursor: "ws-desktop:5"
        })
      },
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
      transport: {
        channel: "cloud",
        fetchSnapshot: vi.fn(),
        pushDirtyTasks: vi.fn().mockRejectedValue(new Error("offline"))
      },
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
      transport: {
        channel: "cloud",
        fetchSnapshot: vi.fn().mockRejectedValue(new Error("snapshot offline")),
        pushDirtyTasks: vi.fn().mockResolvedValue({
          accepted: ["task-1"],
          cursor: "ws-desktop:7"
        })
      },
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.dirty).toBe(false);
    expect(result.syncState.lastCursor).toBe("ws-desktop:7");
    expect(result.syncState.lastSyncError).toBe("snapshot offline");
  });
});
