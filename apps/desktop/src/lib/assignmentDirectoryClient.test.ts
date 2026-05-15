import { describe, expect, it, vi } from "vitest";

import type { AssignmentTarget } from "@tasklist/core";

import { createAssignmentDirectoryClient } from "./assignmentDirectoryClient";

describe("assignmentDirectoryClient", () => {
  it("requests assignment targets from the active channel base url", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-desktop",
        targets: []
      })
    });

    const client = createAssignmentDirectoryClient({
      baseUrl: "http://localhost:3000",
      source: "cloud",
      fetchImpl: fetchMock
    });

    await client.fetchTargets("ws-desktop");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/assignment-targets/ws-desktop"
    );
  });

  it("avoids double slashes when baseUrl already ends with a slash", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-desktop",
        targets: []
      })
    });

    const client = createAssignmentDirectoryClient({
      baseUrl: "http://localhost:3000/",
      source: "cloud",
      fetchImpl: fetchMock
    });

    await client.fetchTargets("ws-desktop");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/assignment-targets/ws-desktop"
    );
  });

  it("normalizes workspaceId and source from the callsite", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "server-workspace",
        targets: [
          {
            id: "user-2",
            workspaceId: "server-workspace",
            name: "Mina",
            kind: "member",
            source: "lan",
            clientType: null,
            online: true,
            lastSeenAt: "2026-05-15T08:10:00.000Z",
            isCurrent: false,
            sortOrder: 20
          } satisfies AssignmentTarget
        ]
      })
    });

    const client = createAssignmentDirectoryClient({
      baseUrl: "http://localhost:3000",
      source: "cloud",
      fetchImpl: fetchMock
    });

    await expect(client.fetchTargets("ws-desktop")).resolves.toEqual([
      expect.objectContaining({
        id: "user-2",
        workspaceId: "ws-desktop",
        source: "cloud"
      })
    ]);
  });

  it("throws an error with the response status when the request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503
    });

    const client = createAssignmentDirectoryClient({
      baseUrl: "http://localhost:3000",
      source: "cloud",
      fetchImpl: fetchMock
    });

    await expect(client.fetchTargets("ws-desktop")).rejects.toThrow(
      "assignment target request failed: 503"
    );
  });
});
