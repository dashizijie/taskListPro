import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWorkspaceRole } from "./workspaceRoleClient";

describe("fetchWorkspaceRole", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches the current workspace role from the cloud service", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", role: "admin" })
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchWorkspaceRole("http://localhost:3000", "ws-web")).resolves.toEqual({
      workspaceId: "ws-web",
      role: "admin"
    });
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/v1/workspace-role/ws-web");
  });

  it("rejects invalid roles instead of trusting malformed responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ workspaceId: "ws-web", role: "owner" })
      })
    );

    await expect(fetchWorkspaceRole("http://localhost:3000", "ws-web")).rejects.toThrow(
      "Invalid workspace role response"
    );
  });

  it("throws a helpful error when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503
      })
    );

    await expect(fetchWorkspaceRole(undefined, "ws-web")).rejects.toThrow(
      "Workspace role request failed: 503"
    );
  });
});
