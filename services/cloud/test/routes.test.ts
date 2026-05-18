import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";

import { buildServer } from "../src/index.js";

const validMessage = {
  channel: "cloud",
  action: "upsert",
  workspaceId: "ws-1",
  entityType: "task",
  entityId: "task-1",
  createdAt: "2026-05-14T10:00:00.000Z",
  payload: {
    id: "task-1",
    workspaceId: "ws-1",
    title: "Sync this task",
    priority: "B",
    status: "doing",
    pinned: false,
    sortIndex: 10,
    assigneeId: "user-1",
    assigneeName: "Alex",
    versionId: "v1",
    versionName: "Launch",
    attachmentCount: 1,
    hasAlert: false,
    updatedAt: "2026-05-14T10:00:00.000Z"
  }
} as const;

describe("cloud routes", () => {
  let app: FastifyInstance;
  const tempDirs: string[] = [];

  beforeEach(() => {
    app = buildServer();
  });

  afterEach(async () => {
    await app.close();

    for (const tempDir of tempDirs.splice(0)) {
      await rm(tempDir, { force: true, recursive: true });
    }
  });

  it("returns a health response", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });

  it("allows local web app origins through CORS", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces",
      headers: {
        origin: "http://localhost:5173"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(response.headers.vary).toBe("Origin");
  });

  it("handles local web app CORS preflight requests", async () => {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/api/v1/workspaces",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type"
      }
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-headers"]).toContain("content-type");
  });

  it("returns assignment targets for a workspace", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/assignment-targets/ws-1"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaceId: "ws-1",
      targets: [
        {
          id: "me",
          workspaceId: "ws-1",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        },
        {
          id: "user-2",
          workspaceId: "ws-1",
          name: "Mina",
          kind: "member",
          source: "cloud",
          clientType: null,
          online: true,
          lastSeenAt: "2026-05-15T08:10:00.000Z",
          isCurrent: false,
          sortOrder: 20
        }
      ]
    });
  });

  it("returns the seeded desktop assignment targets for ws-desktop", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/assignment-targets/ws-desktop"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaceId: "ws-desktop",
      targets: [
        {
          id: "me",
          workspaceId: "ws-desktop",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        },
        {
          id: "user-2",
          workspaceId: "ws-desktop",
          name: "Mina",
          kind: "member",
          source: "cloud",
          clientType: null,
          online: true,
          lastSeenAt: "2026-05-15T08:10:00.000Z",
          isCurrent: false,
          sortOrder: 20
        },
        {
          id: "device-lan-host",
          workspaceId: "ws-desktop",
          name: "局域网主机",
          kind: "device",
          source: "cloud",
          clientType: "lan-host",
          online: false,
          lastSeenAt: "2026-05-15T07:20:00.000Z",
          isCurrent: false,
          sortOrder: 30
        }
      ]
    });
  });

  it("returns the current workspace role for ws-1", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/workspace-role/ws-1"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaceId: "ws-1",
      role: "admin"
    });
  });

  it("returns member role for the seeded desktop workspace", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/workspace-role/ws-desktop"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaceId: "ws-desktop",
      role: "member"
    });
  });

  it("falls back to member role for unknown workspaces", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/workspace-role/ws-unknown"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaceId: "ws-unknown",
      role: "member"
    });
  });

  it("returns seeded workspace summaries", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      workspaces: expect.arrayContaining([
        expect.objectContaining({
          id: "ws-web",
          name: "浏览器工作区",
          createdByName: "Alex",
          adminSecretHash: null
        }),
        expect.objectContaining({
          id: "ws-desktop",
          name: "桌面工作区",
          createdByName: "Mina",
          adminSecretHash: null
        })
      ])
    });
  });

  it("creates and renames a workspace", async () => {
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces",
      payload: {
        name: "移动端筹备",
        createdByName: "晴子"
      }
    });

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.json()).toEqual({
      workspace: expect.objectContaining({
        name: "移动端筹备",
        createdByName: "晴子",
        adminSecretHash: null
      })
    });

    const workspaceId = createResponse.json().workspace.id;
    const renameResponse = await app.inject({
      method: "PATCH",
      url: `/api/v1/workspaces/${workspaceId}`,
      payload: {
        name: "移动端任务台"
      }
    });

    expect(renameResponse.statusCode).toBe(200);
    expect(renameResponse.json()).toEqual({
      workspace: expect.objectContaining({
        id: workspaceId,
        name: "移动端任务台",
        createdByName: "晴子"
      })
    });
  });

  it("manages workspace versions without deleting task version history", async () => {
    const listResponse = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces/ws-web/versions"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      workspaceId: "ws-web",
      versions: expect.arrayContaining([
        expect.objectContaining({
          id: "v1",
          workspaceId: "ws-web",
          name: "发布看板",
          archivedAt: null
        })
      ])
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces/ws-web/versions",
      payload: {
        name: "内测版本"
      }
    });

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.json()).toEqual({
      version: expect.objectContaining({
        workspaceId: "ws-web",
        name: "内测版本",
        archivedAt: null
      })
    });

    const versionId = createResponse.json().version.id;
    const renameResponse = await app.inject({
      method: "PATCH",
      url: `/api/v1/workspaces/ws-web/versions/${versionId}`,
      payload: {
        name: "内测验收"
      }
    });

    expect(renameResponse.statusCode).toBe(200);
    expect(renameResponse.json()).toEqual({
      version: expect.objectContaining({
        id: versionId,
        name: "内测验收",
        archivedAt: null
      })
    });

    const archiveResponse = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/ws-web/versions/${versionId}/archive`
    });

    expect(archiveResponse.statusCode).toBe(200);
    expect(archiveResponse.json()).toEqual({
      version: expect.objectContaining({
        id: versionId,
        name: "内测验收",
        archivedAt: expect.any(String)
      })
    });
  });

  it("creates, lists, and soft-deletes task attachment metadata", async () => {
    const attachmentContent = Buffer.from("# Hello attachment", "utf8");
    const emptyListResponse = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments"
    });

    expect(emptyListResponse.statusCode).toBe(200);
    expect(emptyListResponse.json()).toEqual({
      workspaceId: "ws-web",
      taskId: "task-1",
      attachments: []
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      payload: {
        name: "需求说明.md",
        fileName: "需求说明.md",
        mimeType: "text/markdown",
        size: attachmentContent.byteLength,
        checksum: "sha256:abc",
        contentBase64: attachmentContent.toString("base64")
      }
    });

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.json()).toEqual({
      attachment: expect.objectContaining({
        workspaceId: "ws-web",
        taskId: "task-1",
        name: "需求说明.md",
        fileName: "需求说明.md",
        mimeType: "text/markdown",
        size: attachmentContent.byteLength,
        available: true,
        sourceType: "cloud",
        checksum: "sha256:abc",
        deletedAt: null
      })
    });
    expect(createResponse.json().attachment.previewUrl).toContain(
      "/api/v1/workspaces/ws-web/tasks/task-1/attachments/"
    );
    expect(createResponse.json().attachment.downloadUrl).toContain(
      "/api/v1/workspaces/ws-web/tasks/task-1/attachments/"
    );

    const attachmentId = createResponse.json().attachment.id;
    const previewResponse = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/ws-web/tasks/task-1/attachments/${attachmentId}/preview`
    });

    expect(previewResponse.statusCode).toBe(200);
    expect(previewResponse.headers["content-type"]).toContain("text/markdown");
    expect(previewResponse.body).toBe("# Hello attachment");

    const downloadResponse = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/ws-web/tasks/task-1/attachments/${attachmentId}/download`
    });

    expect(downloadResponse.statusCode).toBe(200);
    expect(downloadResponse.headers["content-disposition"]).toContain(
      encodeURIComponent("需求说明.md")
    );
    expect(downloadResponse.body).toBe("# Hello attachment");

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      workspaceId: "ws-web",
      taskId: "task-1",
      attachments: [
        expect.objectContaining({
          id: attachmentId,
          name: "需求说明.md",
          deletedAt: null
        })
      ]
    });

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/api/v1/workspaces/ws-web/tasks/task-1/attachments/${attachmentId}`
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      attachment: expect.objectContaining({
        id: attachmentId,
        deletedAt: expect.any(String)
      })
    });

    const afterDeleteResponse = await app.inject({
      method: "GET",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments"
    });

    expect(afterDeleteResponse.statusCode).toBe(200);
    expect(afterDeleteResponse.json()).toEqual({
      workspaceId: "ws-web",
      taskId: "task-1",
      attachments: []
    });

    const deletedPreviewResponse = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/ws-web/tasks/task-1/attachments/${attachmentId}/preview`
    });

    expect(deletedPreviewResponse.statusCode).toBe(404);
  });

  it("serves attachment content from durable storage after a server restart", async () => {
    const storageDir = await mkdtemp(join(tmpdir(), "tasklist-cloud-attachments-"));
    const attachmentContent = Buffer.from("restart-safe text", "utf8");
    tempDirs.push(storageDir);
    await app.close();

    app = buildServer({ attachmentStorageDir: storageDir });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      payload: {
        name: "重启后可读.txt",
        fileName: "重启后可读.txt",
        mimeType: "text/plain",
        size: attachmentContent.byteLength,
        contentBase64: attachmentContent.toString("base64")
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const attachmentId = createResponse.json().attachment.id;
    await app.close();

    app = buildServer({ attachmentStorageDir: storageDir });

    const previewResponse = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/ws-web/tasks/task-1/attachments/${attachmentId}/preview`
    });

    expect(previewResponse.statusCode).toBe(200);
    expect(previewResponse.headers["content-type"]).toContain("text/plain");
    expect(previewResponse.body).toBe("restart-safe text");
  });

  it("rejects attachment uploads with invalid content encoding or mismatched size", async () => {
    const invalidBase64Response = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      payload: {
        name: "坏内容.txt",
        fileName: "坏内容.txt",
        mimeType: "text/plain",
        size: 4,
        contentBase64: "not-valid-base64!"
      }
    });

    expect(invalidBase64Response.statusCode).toBe(400);
    expect(invalidBase64Response.json()).toEqual({
      error: "Attachment metadata is invalid"
    });

    const mismatchedSizeResponse = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces/ws-web/tasks/task-1/attachments",
      payload: {
        name: "大小不符.txt",
        fileName: "大小不符.txt",
        mimeType: "text/plain",
        size: 999,
        contentBase64: Buffer.from("actual content", "utf8").toString("base64")
      }
    });

    expect(mismatchedSizeResponse.statusCode).toBe(400);
    expect(mismatchedSizeResponse.json()).toEqual({
      error: "Attachment metadata is invalid"
    });
  });

  it("stores task upserts in memory and serves snapshots by workspace", async () => {
    const upsertResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [validMessage]
      }
    });

    expect(upsertResponse.statusCode).toBe(200);
    expect(upsertResponse.json()).toEqual({
      accepted: ["task-1"],
      cursor: "ws-1:1"
    });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:1",
      tasks: [
        {
          id: "task-1",
          workspaceId: "ws-1",
          title: "Sync this task",
          priority: "B",
          status: "doing",
          pinned: false,
          sortIndex: 10,
          assigneeId: "user-1",
          assigneeName: "Alex",
          versionId: "v1",
          versionName: "Launch",
          attachmentCount: 1,
          hasAlert: false,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }
      ]
    });
  });

  it("serves task snapshots from durable storage after a server restart", async () => {
    const storageDir = await mkdtemp(join(tmpdir(), "tasklist-cloud-tasks-"));
    tempDirs.push(storageDir);
    await app.close();

    app = buildServer({ taskStorageDir: storageDir });

    const upsertResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [validMessage]
      }
    });

    expect(upsertResponse.statusCode).toBe(200);
    await app.close();

    app = buildServer({ taskStorageDir: storageDir });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:1",
      tasks: [
        expect.objectContaining({
          id: "task-1",
          title: "Sync this task",
          updatedAt: "2026-05-14T10:00:00.000Z"
        })
      ]
    });
  });

  it("rejects upserts that do not match the shared task payload shape", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            channel: "cloud",
            action: "upsert",
            workspaceId: "ws-1",
            entityType: "task",
            entityId: "task-1",
            createdAt: "2026-05-14T10:00:00.000Z",
            payload: {
              id: "task-1",
              workspaceId: "ws-1",
              title: "Incomplete task",
              priority: "B",
              status: "todo",
              updatedAt: "2026-05-14T10:00:00.000Z"
            }
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects mismatched workspace ids between request, message, and payload", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            workspaceId: "ws-2"
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects mismatched entity ids between message and payload", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            entityId: "task-2"
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects non-upsert sync actions on the upsert route", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            action: "delete"
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("deletes a stored task and removes it from the workspace snapshot", async () => {
    await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [validMessage]
      }
    });

    const deleteResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/delete",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            channel: "cloud",
            action: "delete",
            workspaceId: "ws-1",
            entityType: "task",
            entityId: "task-1",
            createdAt: "2026-05-14T11:00:00.000Z",
            payload: null
          }
        ]
      }
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      accepted: ["task-1"],
      cursor: "ws-1:2"
    });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:2",
      tasks: []
    });
  });

  it("rejects a mixed batch atomically and leaves an existing snapshot unchanged", async () => {
    await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [validMessage]
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            entityId: "task-2",
            payload: {
              ...validMessage.payload,
              id: "task-2",
              title: "Another task"
            }
          },
          {
            ...validMessage,
            entityId: "task-3"
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:1",
      tasks: [
        {
          id: "task-1",
          workspaceId: "ws-1",
          title: "Sync this task",
          priority: "B",
          status: "doing",
          pinned: false,
          sortIndex: 10,
          assigneeId: "user-1",
          assigneeName: "Alex",
          versionId: "v1",
          versionName: "Launch",
          attachmentCount: 1,
          hasAlert: false,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }
      ]
    });
  });

  it("rejects unknown payload properties and persists nothing", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      headers: {
        "content-type": "application/json"
      },
      payload: JSON.stringify({
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            payload: {
              ...validMessage.payload,
              unexpectedFlag: true
            }
          }
        ]
      })
    });

    expect(response.statusCode).toBe(400);

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:0",
      tasks: []
    });
  });

  it("rejects empty upsert batches without advancing the cursor or persisting state", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: []
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      accepted: [],
      cursor: "ws-1:0"
    });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      cursor: "ws-1:0",
      tasks: []
    });
  });

  it("rejects invalid updatedAt values", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            payload: {
              ...validMessage.payload,
              updatedAt: "not-a-datetime"
            }
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects negative sortIndex values", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            payload: {
              ...validMessage.payload,
              sortIndex: -1
            }
          }
        ]
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects fractional or negative attachmentCount values", async () => {
    const fractionalResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            payload: {
              ...validMessage.payload,
              attachmentCount: 1.5
            }
          }
        ]
      }
    });

    expect(fractionalResponse.statusCode).toBe(400);

    const negativeResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        messages: [
          {
            ...validMessage,
            payload: {
              ...validMessage.payload,
              attachmentCount: -1
            }
          }
        ]
      }
    });

    expect(negativeResponse.statusCode).toBe(400);
  });
});
