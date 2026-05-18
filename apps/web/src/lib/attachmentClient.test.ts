import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createTaskAttachment,
  deleteTaskAttachment,
  fetchTaskAttachments
} from "./attachmentClient";

describe("attachmentClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches task attachments from the cloud service", async () => {
    const attachment = createAttachment();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        taskId: "task-1",
        attachments: [attachment]
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchTaskAttachments("http://localhost:3000", "ws-web", "task-1")
    ).resolves.toEqual([attachment]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      {
        headers: {
          accept: "application/json"
        }
      }
    );
  });

  it("creates attachment metadata from a file", async () => {
    const attachment = createAttachment({ fileName: "截图.png", mimeType: "image/png" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ attachment })
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["image"], "截图.png", { type: "image/png" });

    await expect(
      createTaskAttachment("http://localhost:3000", "ws-web", "task-1", file)
    ).resolves.toEqual(attachment);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          name: "截图.png",
          fileName: "截图.png",
          mimeType: "image/png",
          size: 5,
          checksum: null,
          contentBase64: "aW1hZ2U="
        })
      }
    );
  });

  it("deletes attachment metadata", async () => {
    const attachment = createAttachment({ deletedAt: "2026-05-18T08:00:00.000Z" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ attachment })
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      deleteTaskAttachment("http://localhost:3000", "ws-web", "task-1", "attachment-1")
    ).resolves.toEqual(attachment);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/workspaces/ws-web/tasks/task-1/attachments/attachment-1",
      {
        method: "DELETE",
        headers: {
          accept: "application/json"
        }
      }
    );
  });

  it("rejects malformed attachment list responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          taskId: "task-1",
          attachments: [{ id: "broken" }]
        })
      })
    );

    await expect(
      fetchTaskAttachments("http://localhost:3000", "ws-web", "task-1")
    ).rejects.toThrow("Invalid attachment list response");
  });
});

function createAttachment(overrides = {}) {
  return {
    id: "attachment-1",
    workspaceId: "ws-web",
    taskId: "task-1",
    name: "需求说明.md",
    fileName: "需求说明.md",
    mimeType: "text/markdown",
    size: 42,
    available: true,
    sourceType: "cloud",
    storageId: "cloud:ws-web:task-1:attachment-1",
    previewUrl: "/preview",
    downloadUrl: "/download",
    checksum: null,
    createdAt: "2026-05-18T08:00:00.000Z",
    updatedAt: "2026-05-18T08:00:00.000Z",
    deletedAt: null,
    ...overrides
  };
}
