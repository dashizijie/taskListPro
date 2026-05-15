import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import {
  createDesktopDatabase,
  createLazySqlExecutor,
  createMemorySqlExecutor,
  type PersistedSyncState
} from "./database";

const task: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-desktop",
  title: "持久化本地任务",
  priority: "B",
  status: "doing",
  pinned: false,
  sortIndex: 10,
  assigneeId: "me",
  assigneeName: "当前账号",
  versionId: "v1",
  versionName: "v1.0",
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T12:00:00.000Z"
};

describe("desktop database", () => {
  it("initializes task and sync tables before use", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();

    expect(executor.tables()).toEqual(["sync_state", "tasks"]);
  });

  it("persists and reloads a task with dirty sync metadata", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();
    await database.upsertTask(task, { dirty: true, lastSyncedAt: null });

    await database.markTasksSynced(["task-1"], "2026-05-14T12:30:00.000Z");
    const tasks = await database.listTasks("ws-desktop");

    expect(tasks).toEqual([
      {
        ...task,
        dirty: false,
        lastSyncedAt: "2026-05-14T12:30:00.000Z"
      }
    ]);
  });

  it("stores workspace-level sync state separately from tasks", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();
    await database.writeSyncState({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T12:35:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "CLOUD"
    });

    expect(await database.readSyncState("ws-desktop")).toEqual<PersistedSyncState>({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T12:35:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "CLOUD"
    });
  });

  it("accepts LAN as a successful sync channel", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();
    await database.writeSyncState({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:3",
      lastSyncAt: "2026-05-14T12:40:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "LAN"
    });

    expect(await database.readSyncState("ws-desktop")).toEqual<PersistedSyncState>({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:3",
      lastSyncAt: "2026-05-14T12:40:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "LAN"
    });
  });

  it("loads an async sql executor lazily and reuses it across calls", async () => {
    const execute = vi.fn().mockResolvedValue(undefined);
    const select = vi.fn().mockResolvedValue([]);
    const loader = vi.fn().mockResolvedValue({
      execute,
      select,
      tables: () => []
    });
    const executor = createLazySqlExecutor(loader);

    await executor.execute("select 1");
    await executor.select("select 2");

    expect(loader).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith("select 1", undefined);
    expect(select).toHaveBeenCalledWith("select 2", undefined);
  });
});
