import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAssignmentTargets } from "./assignmentDirectoryClient";

describe("fetchAssignmentTargets", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests the Cloud assignment directory endpoint for the workspace", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        targets: []
      })
    });

    vi.stubGlobal("fetch", fetchMock);

    await fetchAssignmentTargets("https://cloud.example/base/", "ws-web");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://cloud.example/api/v1/assignment-targets/ws-web",
      expect.objectContaining({
        headers: {
          accept: "application/json"
        }
      })
    );
  });

  it("returns the shared assignment target shape", async () => {
    const responseBody = {
      workspaceId: "ws-web",
      targets: [
        {
          id: "me",
          workspaceId: "ws-web",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        }
      ]
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchAssignmentTargets("https://cloud.example/base/", "ws-web")
    ).resolves.toEqual(responseBody.targets);
  });

  it("throws when the assignment directory request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({})
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchAssignmentTargets("https://cloud.example/base/", "ws-web")
    ).rejects.toThrow("Assignment directory failed for ws-web");
  });
});
