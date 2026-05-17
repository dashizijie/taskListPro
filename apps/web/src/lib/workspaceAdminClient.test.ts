import { afterEach, describe, expect, it, vi } from "vitest";

import {
  archiveWorkspaceVersion,
  createWorkspace,
  createWorkspaceVersion,
  fetchWorkspaceVersions,
  fetchWorkspaces,
  renameWorkspace,
  renameWorkspaceVersion
} from "./workspaceAdminClient";

describe("workspaceAdminClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches workspace summaries from the cloud service", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaces: [
          {
            id: "ws-web",
            name: "浏览器工作区",
            createdByName: "Alex",
            adminSecretHash: null,
            createdAt: "2026-05-14T08:00:00.000Z",
            updatedAt: "2026-05-14T08:00:00.000Z"
          }
        ]
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchWorkspaces("http://localhost:3000")).resolves.toEqual([
      expect.objectContaining({ id: "ws-web", name: "浏览器工作区" })
    ]);
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/v1/workspaces");
  });

  it("creates and renames workspaces", async () => {
    const workspace = {
      id: "ws-new",
      name: "移动端筹备",
      createdByName: "晴子",
      adminSecretHash: null,
      createdAt: "2026-05-18T08:00:00.000Z",
      updatedAt: "2026-05-18T08:00:00.000Z"
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ workspace })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ workspace: { ...workspace, name: "移动端任务台" } })
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createWorkspace("http://localhost:3000", {
        name: "移动端筹备",
        createdByName: "晴子"
      })
    ).resolves.toEqual(workspace);
    await expect(
      renameWorkspace("http://localhost:3000", "ws-new", "移动端任务台")
    ).resolves.toEqual({ ...workspace, name: "移动端任务台" });

    expect(fetchMock.mock.calls[0]).toEqual([
      "http://localhost:3000/api/v1/workspaces",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "移动端筹备", createdByName: "晴子" })
      })
    ]);
    expect(fetchMock.mock.calls[1]).toEqual([
      "http://localhost:3000/api/v1/workspaces/ws-new",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ name: "移动端任务台" })
      })
    ]);
  });

  it("creates, renames, and archives workspace versions", async () => {
    const version = {
      id: "version-1",
      workspaceId: "ws-web",
      name: "内测版本",
      archivedAt: null,
      createdAt: "2026-05-18T08:00:00.000Z",
      updatedAt: "2026-05-18T08:00:00.000Z"
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ workspaceId: "ws-web", versions: [version] })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ version })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ version: { ...version, name: "内测验收" } })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          version: { ...version, archivedAt: "2026-05-18T09:00:00.000Z" }
        })
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchWorkspaceVersions("http://localhost:3000", "ws-web")).resolves.toEqual([
      version
    ]);
    await expect(
      createWorkspaceVersion("http://localhost:3000", "ws-web", "内测版本")
    ).resolves.toEqual(version);
    await expect(
      renameWorkspaceVersion("http://localhost:3000", "ws-web", "version-1", "内测验收")
    ).resolves.toEqual({ ...version, name: "内测验收" });
    await expect(
      archiveWorkspaceVersion("http://localhost:3000", "ws-web", "version-1")
    ).resolves.toEqual({
      ...version,
      archivedAt: "2026-05-18T09:00:00.000Z"
    });
  });

  it("rejects malformed workspace responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ workspaces: [{ id: "ws-web" }] })
      })
    );

    await expect(fetchWorkspaces("http://localhost:3000")).rejects.toThrow(
      "Invalid workspace list response"
    );
  });
});
