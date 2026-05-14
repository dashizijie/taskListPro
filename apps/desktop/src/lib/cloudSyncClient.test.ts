import { describe, expect, it, vi } from "vitest";

import type { SnapshotResponse, UpsertResponse } from "@tasklist/sync";

import { fetchSnapshot, pushDirtyTasks } from "./cloudSyncClient";

describe("cloudSyncClient", () => {
  it("requests a workspace snapshot from the shared Cloud endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:3",
          tasks: []
        }) satisfies SnapshotResponse
    });

    await fetchSnapshot("ws-desktop", {
      baseUrl: "http://localhost:3000",
      fetchImpl: fetchMock
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/sync/snapshot/ws-desktop"
    );
  });

  it("throws a snapshot error with the response status when the request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503
    });

    await expect(
      fetchSnapshot("ws-desktop", {
        baseUrl: "http://localhost:3000",
        fetchImpl: fetchMock
      })
    ).rejects.toThrow("snapshot failed: 503");
  });

  it("pushes complete upsert messages to the Cloud upsert route", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          accepted: ["task-1"],
          cursor: "ws-desktop:4"
        }) satisfies UpsertResponse
    });

    await pushDirtyTasks(
      {
        workspaceId: "ws-desktop",
        messages: [
          {
            channel: "cloud",
            action: "upsert",
            workspaceId: "ws-desktop",
            entityType: "task",
            entityId: "task-1",
            createdAt: "2026-05-14T13:00:00.000Z",
            payload: {
              id: "task-1",
              workspaceId: "ws-desktop",
              title: "Sync task",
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
            }
          }
        ]
      },
      {
        baseUrl: "http://localhost:3000",
        fetchImpl: fetchMock
      }
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/sync/upsert",
      expect.objectContaining({
        method: "POST"
      })
    );
  });

  it("throws an upsert error with the response status when the request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400
    });

    await expect(
      pushDirtyTasks(
        {
          workspaceId: "ws-desktop",
          messages: []
        },
        {
          baseUrl: "http://localhost:3000",
          fetchImpl: fetchMock
        }
      )
    ).rejects.toThrow("upsert failed: 400");
  });
});
