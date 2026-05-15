import { describe, expect, it, vi } from "vitest";

import type { AssignmentTarget, TaskRecord } from "@tasklist/core";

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

    expect(executor.tables()).toEqual(["assignment_targets", "sync_state", "tasks"]);
  });

  it("throws when assignment target cache is accessed before initialization", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());

    await expect(database.listAssignmentTargets("ws-desktop")).rejects.toThrow(
      "no such table: assignment_targets"
    );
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

  it("replaces assignment targets for one workspace", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);
    await database.initialize();

    await database.replaceAssignmentTargets("ws-desktop", [
      {
        id: "me",
        workspaceId: "ws-desktop",
        name: "当前账号",
        kind: "self",
        source: "cloud",
        clientType: "desktop-app",
        online: true,
        lastSeenAt: "2026-05-15T08:00:00.000Z",
        isCurrent: true,
        sortOrder: 0
      } satisfies AssignmentTarget
    ]);

    expect(await database.listAssignmentTargets("ws-desktop")).toEqual([
      {
        id: "me",
        workspaceId: "ws-desktop",
        name: "当前账号",
        kind: "self",
        source: "cloud",
        clientType: "desktop-app",
        online: true,
        lastSeenAt: "2026-05-15T08:00:00.000Z",
        isCurrent: true,
        sortOrder: 0
      }
    ]);
  });

  it("rejects duplicate assignment targets in the same workspace", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();

    await expect(
      database.replaceAssignmentTargets("ws-desktop", [
        {
          id: "me",
          workspaceId: "ws-desktop",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        },
        {
          id: "me",
          workspaceId: "ws-desktop",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        }
      ])
    ).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it("keeps the previous assignment target cache when a replacement write fails", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.replaceAssignmentTargets("ws-desktop", [
      {
        id: "user-2",
        workspaceId: "ws-desktop",
        name: "Mina",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: "2026-05-15T08:10:00.000Z",
        isCurrent: false,
        sortOrder: 20
      }
    ]);

    await expect(
      database.replaceAssignmentTargets("ws-desktop", [
        {
          id: "me",
          workspaceId: "ws-desktop",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        },
        {
          id: "me",
          workspaceId: "ws-desktop",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        }
      ])
    ).rejects.toThrow(/UNIQUE constraint failed/);

    expect(await database.listAssignmentTargets("ws-desktop")).toEqual([
      {
        id: "user-2",
        workspaceId: "ws-desktop",
        name: "Mina",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: "2026-05-15T08:10:00.000Z",
        isCurrent: false,
        sortOrder: 20
      }
    ]);
  });

  it("normalizes assignment target workspaceId to the callsite to avoid cross-workspace pollution", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();

    await database.replaceAssignmentTargets("ws-1", [
      {
        id: "user-2",
        workspaceId: "ws-2",
        name: "Mina",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: "2026-05-15T08:10:00.000Z",
        isCurrent: false,
        sortOrder: 20
      }
    ]);

    expect(await database.listAssignmentTargets("ws-1")).toEqual([
      expect.objectContaining({
        id: "user-2",
        workspaceId: "ws-1"
      })
    ]);
    expect(await database.listAssignmentTargets("ws-2")).toEqual([]);
  });

  it("sorts assignment targets by isCurrent > online > sortOrder > name", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);
    await database.initialize();

    await database.replaceAssignmentTargets("ws-desktop", [
      {
        id: "t-online-z",
        workspaceId: "ws-desktop",
        name: "Zed",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: "2026-05-15T08:10:00.000Z",
        isCurrent: false,
        sortOrder: 10
      },
      {
        id: "t-online-a",
        workspaceId: "ws-desktop",
        name: "Amy",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: "2026-05-15T08:10:00.000Z",
        isCurrent: false,
        sortOrder: 10
      },
      {
        id: "t-offline-first",
        workspaceId: "ws-desktop",
        name: "Bob",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: false,
        lastSeenAt: null,
        isCurrent: false,
        sortOrder: 0
      },
      {
        id: "t-current-offline",
        workspaceId: "ws-desktop",
        name: "Current",
        kind: "self",
        source: "cloud",
        clientType: "desktop-app",
        online: false,
        lastSeenAt: "2026-05-15T08:00:00.000Z",
        isCurrent: true,
        sortOrder: 999
      },
      {
        id: "t-online-sort-0",
        workspaceId: "ws-desktop",
        name: "Aaron",
        kind: "member",
        source: "cloud",
        clientType: null,
        online: true,
        lastSeenAt: null,
        isCurrent: false,
        sortOrder: 0
      }
    ]);

    expect((await database.listAssignmentTargets("ws-desktop")).map((t) => t.id)).toEqual([
      "t-current-offline",
      "t-online-sort-0",
      "t-online-a",
      "t-online-z",
      "t-offline-first"
    ]);
  });
});
