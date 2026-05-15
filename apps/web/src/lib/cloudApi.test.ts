import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWorkspaceSnapshot, pushTaskDelete, pushTaskUpsert } from "./cloudApi";

describe("fetchWorkspaceSnapshot", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests the workspace snapshot endpoint for the given workspace id", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-1",
        cursor: "ws-1:1",
        tasks: []
      })
    });

    vi.stubGlobal("fetch", fetchMock);

    await fetchWorkspaceSnapshot("https://cloud.example/base/", "ws-1");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://cloud.example/api/v1/sync/snapshot/ws-1",
      expect.objectContaining({
        headers: {
          accept: "application/json"
        }
      })
    );
  });

  it("returns the shared snapshot response shape", async () => {
    const snapshot = {
      workspaceId: "ws-1",
      cursor: "ws-1:1",
      tasks: []
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => snapshot
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchWorkspaceSnapshot("https://cloud.example/base/", "ws-1")
    ).resolves.toEqual(snapshot);
  });

  it("uses the default base url when one is not provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-1",
        cursor: "ws-1:1",
        tasks: []
      })
    });

    vi.stubGlobal("fetch", fetchMock);

    await fetchWorkspaceSnapshot(undefined, "ws-1");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8787/api/v1/sync/snapshot/ws-1",
      expect.objectContaining({
        headers: {
          accept: "application/json"
        }
      })
    );
  });
});

describe("pushTaskUpsert", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts a task upsert message to the cloud api", async () => {
    const responseBody = {
      accepted: ["task-1"],
      cursor: "ws-1:2"
    };
    const task = {
      id: "task-1",
      workspaceId: "ws-1",
      title: "修复辅助契约",
      priority: "A" as const,
      status: "doing" as const,
      pinned: false,
      sortIndex: 10,
      assigneeId: null,
      assigneeName: null,
      versionId: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-14T00:00:00.000Z"
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      pushTaskUpsert("https://cloud.example/base/", "ws-1", task)
    ).resolves.toEqual(responseBody);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit
    ];

    expect(requestUrl).toBe("https://cloud.example/api/v1/sync/upsert");
    expect(requestInit).toMatchObject({
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      }
    });
    expect(JSON.parse(String(requestInit.body))).toEqual({
      workspaceId: "ws-1",
      messages: [
        expect.objectContaining({
          channel: "cloud",
          action: "upsert",
          workspaceId: "ws-1",
          entityType: "task",
          entityId: "task-1",
          payload: task
        })
      ]
    });
  });
});

describe("pushTaskDelete", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts a task delete message to the cloud api", async () => {
    const responseBody = {
      accepted: ["task-1"],
      cursor: "ws-1:3"
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      pushTaskDelete("https://cloud.example/base/", "ws-1", "task-1")
    ).resolves.toEqual(responseBody);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit
    ];

    expect(requestUrl).toBe("https://cloud.example/api/v1/sync/delete");
    expect(requestInit).toMatchObject({
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      }
    });
    expect(JSON.parse(String(requestInit.body))).toEqual({
      workspaceId: "ws-1",
      messages: [
        expect.objectContaining({
          channel: "cloud",
          action: "delete",
          workspaceId: "ws-1",
          entityType: "task",
          entityId: "task-1",
          payload: null
        })
      ]
    });
  });
});
