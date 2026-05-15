import { describe, expect, it, vi } from "vitest";

import type { SnapshotResponse, UpsertRequest } from "@tasklist/sync";

import {
  createCloudTransport,
  createLanTransport,
  resolveDesktopTransport
} from "./syncTransport";

describe("syncTransport", () => {
  it("builds cloud requests against the cloud base url and keeps cloud channels", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:1",
          tasks: []
        }) satisfies SnapshotResponse
    });

    const transport = createCloudTransport({
      baseUrl: "http://localhost:3000",
      fetchImpl: fetchMock
    });

    await transport.fetchSnapshot("ws-desktop");
    await transport.pushDirtyTasks({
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
            title: "同步任务",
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
          }
        }
      ]
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:3000/api/v1/sync/snapshot/ws-desktop"
    );

    const upsertCall = fetchMock.mock.calls[1];
    expect(upsertCall?.[0]).toBe("http://localhost:3000/api/v1/sync/upsert");
    const requestBody = JSON.parse(String(upsertCall?.[1]?.body)) as UpsertRequest;
    expect(requestBody.messages[0]?.channel).toBe("cloud");
  });

  it("builds lan requests against the lan base url and keeps lan channels", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:2",
          tasks: []
        }) satisfies SnapshotResponse
    });

    const transport = createLanTransport({
      baseUrl: "http://127.0.0.1:4010",
      fetchImpl: fetchMock
    });

    await transport.fetchSnapshot("ws-desktop");
    await transport.pushDirtyTasks({
      workspaceId: "ws-desktop",
      messages: [
        {
          channel: "lan",
          action: "upsert",
          workspaceId: "ws-desktop",
          entityType: "task",
          entityId: "task-1",
          createdAt: "2026-05-14T13:00:00.000Z",
          payload: {
            id: "task-1",
            workspaceId: "ws-desktop",
            title: "同步任务",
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
          }
        }
      ]
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:4010/api/v1/sync/snapshot/ws-desktop"
    );

    const upsertCall = fetchMock.mock.calls[1];
    expect(upsertCall?.[0]).toBe("http://127.0.0.1:4010/api/v1/sync/upsert");
    const requestBody = JSON.parse(String(upsertCall?.[1]?.body)) as UpsertRequest;
    expect(requestBody.messages[0]?.channel).toBe("lan");
  });

  it("resolves the configured transport channel", () => {
    expect(
      resolveDesktopTransport({
        channel: "lan",
        cloudBaseUrl: "http://localhost:3000",
        lanBaseUrl: "http://127.0.0.1:4010",
        fetchImpl: vi.fn()
      }).channel
    ).toBe("lan");
  });
});
