import { describe, expect, it, vi } from "vitest";

import type { AssignmentTarget } from "@tasklist/core";

import { createDesktopDatabase, createMemorySqlExecutor } from "./database";
import { createAssignmentDirectoryRepository } from "./assignmentDirectoryRepository";

describe("assignmentDirectoryRepository", () => {
  it("returns stale cached targets when remote refresh fails", async () => {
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

    const repository = createAssignmentDirectoryRepository({
      database,
      fetchTargets: vi.fn().mockRejectedValue(new Error("offline"))
    });

    await expect(repository.refresh("ws-desktop")).resolves.toEqual({
      state: "stale",
      targets: [
        expect.objectContaining({
          id: "user-2",
          name: "Mina"
        })
      ]
    });
  });

  it("rethrows database errors even when remote fetch succeeds", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();

    const repository = createAssignmentDirectoryRepository({
      database: {
        ...database,
        replaceAssignmentTargets: vi.fn().mockRejectedValue(new Error("db down"))
      },
      fetchTargets: vi.fn().mockResolvedValue([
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
    });

    await expect(repository.refresh("ws-desktop")).rejects.toThrow("db down");
  });

  it("preserves the previous cache when a refresh write fails", async () => {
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

    const repository = createAssignmentDirectoryRepository({
      database,
      fetchTargets: vi.fn().mockResolvedValue([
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
          name: "重复当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 1
        }
      ])
    });

    await expect(repository.refresh("ws-desktop")).rejects.toThrow(/UNIQUE constraint failed/);
    expect(await database.listAssignmentTargets("ws-desktop")).toEqual([
      expect.objectContaining({
        id: "user-2",
        name: "Mina"
      })
    ]);
  });

  it("writes the remote targets into cache on success", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();

    const fetchTargets = vi.fn().mockResolvedValue([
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
    ] satisfies AssignmentTarget[]);

    const repository = createAssignmentDirectoryRepository({
      database,
      fetchTargets
    });

    await expect(repository.refresh("ws-desktop")).resolves.toEqual({
      state: "idle",
      targets: [
        expect.objectContaining({
          id: "me",
          name: "当前账号"
        })
      ]
    });

    expect(fetchTargets).toHaveBeenCalledWith("ws-desktop");
    expect(await database.listAssignmentTargets("ws-desktop")).toHaveLength(1);
  });
});
