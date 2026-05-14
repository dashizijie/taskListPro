import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWorkspaceSnapshot } from "./cloudApi";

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
});
