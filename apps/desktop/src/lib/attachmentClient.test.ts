import { describe, expect, it, vi } from "vitest";

import {
  createTaskAttachment,
  fetchTaskAttachments
} from "./attachmentClient";

describe("desktop attachmentClient", () => {
  it("fetches task attachments from the Cloud attachment endpoint", async () => {
    const attachment = createAttachment();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-desktop",
        taskId: "task-1",
        attachments: [attachment]
      })
    });

    await expect(
      fetchTaskAttachments("ws-desktop", "task-1", {
        baseUrl: "http://localhost:3000",
        fetchImpl: fetchMock
      })
    ).resolves.toEqual([attachment]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/workspaces/ws-desktop/tasks/task-1/attachments",
      {
        headers: {
          accept: "application/json"
        }
      }
    );
  });

  it("uploads attachment content to Cloud and validates the response", async () => {
    const attachment = createAttachment({ fileName: "设计稿.png", mimeType: "image/png" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ attachment })
    });

    await expect(
      createTaskAttachment(
        "ws-desktop",
        "task-1",
        new File(["image"], "设计稿.png", { type: "image/png" }),
        {
          baseUrl: "http://localhost:3000",
          fetchImpl: fetchMock
        }
      )
    ).resolves.toEqual(attachment);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/workspaces/ws-desktop/tasks/task-1/attachments",
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          name: "设计稿.png",
          fileName: "设计稿.png",
          mimeType: "image/png",
          size: 5,
          checksum: null,
          contentBase64: "aW1hZ2U="
        })
      }
    );
  });

  it("rejects malformed attachment responses", async () => {
    await expect(
      fetchTaskAttachments("ws-desktop", "task-1", {
        fetchImpl: vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            workspaceId: "ws-desktop",
            taskId: "task-1",
            attachments: [{ id: "broken" }]
          })
        })
      })
    ).rejects.toThrow("Invalid attachment list response");
  });
});

function createAttachment(overrides = {}) {
  return {
    id: "attachment-1",
    workspaceId: "ws-desktop",
    taskId: "task-1",
    name: "需求说明.md",
    fileName: "需求说明.md",
    mimeType: "text/markdown",
    size: 42,
    available: true,
    sourceType: "cloud",
    storageId: "cloud:ws-desktop:task-1:attachment-1",
    previewUrl: "/preview",
    downloadUrl: "/download",
    checksum: null,
    createdAt: "2026-05-18T08:00:00.000Z",
    updatedAt: "2026-05-18T08:00:00.000Z",
    deletedAt: null,
    ...overrides
  };
}
