import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from "node:fs";
import { join } from "node:path";
import Fastify from "fastify";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type AssignmentTarget,
  type TaskAttachment,
  type TaskRecord,
  type WorkspaceSummary,
  type WorkspaceVersion,
  type WorkspaceRole
} from "@tasklist/core";
import {
  SYNC_CHANNELS,
  createSnapshotResponse,
  type DeleteMessage,
  type DeleteRequest,
  type SnapshotResponse,
  type UpsertMessage,
  type UpsertRequest,
  type UpsertResponse
} from "@tasklist/sync";

type TaskStore = Map<string, Map<string, TaskRecord>>;
type CursorStore = Map<string, number>;
type AssignmentTargetStore = Map<string, AssignmentTarget[]>;
type WorkspaceRoleStore = Map<string, WorkspaceRole>;
type WorkspaceStore = Map<string, WorkspaceSummary>;
type WorkspaceVersionStore = Map<string, WorkspaceVersion[]>;
type AttachmentStore = Map<string, Map<string, TaskAttachment>>;
type AttachmentContentStore = Map<string, Map<string, Buffer>>;

interface CloudServerOptions {
  attachmentStorageDir?: string;
  taskStorageDir?: string;
  maxAttachmentSize?: number; // 附件大小限制（字节），默认50MB
}

export function buildServer(options: CloudServerOptions = {}) {
  const app = Fastify({
    ajv: {
      customOptions: {
        removeAdditional: false
      }
    }
  });
  const store: TaskStore = new Map();
  const cursors: CursorStore = new Map();
  const taskStorage = options.taskStorageDir
    ? createTaskStorage(options.taskStorageDir)
    : null;
  const attachments: AttachmentStore = new Map();
  const attachmentContents: AttachmentContentStore = new Map();
  const attachmentStorage = options.attachmentStorageDir
    ? createAttachmentStorage(options.attachmentStorageDir)
    : null;
  const maxAttachmentSize = options.maxAttachmentSize ?? 50 * 1024 * 1024; // 默认50MB

  if (attachmentStorage) {
    loadPersistedAttachments(attachmentStorage, attachments, attachmentContents);
    validateAttachmentIntegrity(attachmentStorage, attachments, attachmentContents);
  }

  if (taskStorage) {
    loadPersistedTasks(taskStorage, store, cursors);
  }
  const assignmentTargets: AssignmentTargetStore = new Map([
    [
      "ws-1",
      [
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
    ],
    [
      "ws-desktop",
      [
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
    ]
  ]);
  const workspaceRoles: WorkspaceRoleStore = new Map([
    ["ws-1", "admin"],
    ["ws-web", "admin"],
    ["ws-desktop", "member"]
  ]);
  const workspaces: WorkspaceStore = new Map(
    [
      createSeedWorkspace("ws-1", "默认工作区", "Alex", "2026-05-14T08:00:00.000Z"),
      createSeedWorkspace("ws-web", "浏览器工作区", "Alex", "2026-05-14T08:00:00.000Z"),
      createSeedWorkspace("ws-desktop", "桌面工作区", "Mina", "2026-05-15T08:00:00.000Z")
    ].map((workspace) => [workspace.id, workspace])
  );
  const workspaceVersions: WorkspaceVersionStore = new Map([
    [
      "ws-web",
      [
        createSeedVersion("v1", "ws-web", "发布看板", "2026-05-14T08:00:00.000Z"),
        createSeedVersion("v2", "ws-web", "运维评审", "2026-05-14T09:00:00.000Z")
      ]
    ],
    [
      "ws-1",
      [createSeedVersion("v1", "ws-1", "Launch", "2026-05-14T08:00:00.000Z")]
    ],
    [
      "ws-desktop",
      [createSeedVersion("v1", "ws-desktop", "桌面体验", "2026-05-15T08:00:00.000Z")]
    ]
  ]);

  app.addHook("onRequest", async (request, reply) => {
    applyLocalDevCorsHeaders(request.headers.origin, reply);

    if (request.method === "OPTIONS") {
      reply.code(204).send();
    }
  });

  app.get("/health", async () => {
    return { ok: true };
  });

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/assignment-targets/:workspaceId",
    async (request) => {
      return {
        workspaceId: request.params.workspaceId,
        targets: assignmentTargets.get(request.params.workspaceId) ?? []
      };
    }
  );

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/workspace-role/:workspaceId",
    async (request) => {
      return {
        workspaceId: request.params.workspaceId,
        role: workspaceRoles.get(request.params.workspaceId) ?? "member"
      };
    }
  );

  app.get("/api/v1/workspaces", async () => {
    return {
      workspaces: Array.from(workspaces.values())
    };
  });

  app.post<{ Body: { name?: unknown; createdByName?: unknown } }>(
    "/api/v1/workspaces",
    async (request, reply) => {
      const name = normalizeRequiredName(request.body.name);
      const createdByName = normalizeRequiredName(request.body.createdByName);

      if (!name || !createdByName) {
        reply.code(400);

        return { error: "Workspace name and creator name are required" };
      }

      const now = new Date().toISOString();
      const workspace: WorkspaceSummary = {
        id: `ws-${slugifyWorkspaceId(name)}-${workspaces.size + 1}`,
        name,
        createdByName,
        adminSecretHash: null,
        createdAt: now,
        updatedAt: now
      };
      workspaces.set(workspace.id, workspace);
      workspaceVersions.set(workspace.id, []);
      workspaceRoles.set(workspace.id, "admin");
      assignmentTargets.set(workspace.id, [
        createCurrentAssignmentTarget(workspace.id, createdByName)
      ]);

      reply.code(201);

      return { workspace };
    }
  );

  app.patch<{
    Body: { name?: unknown };
    Params: { workspaceId: string };
  }>("/api/v1/workspaces/:workspaceId", async (request, reply) => {
    const workspace = workspaces.get(request.params.workspaceId);
    const name = normalizeRequiredName(request.body.name);

    if (!workspace) {
      reply.code(404);

      return { error: "Workspace not found" };
    }

    if (!name) {
      reply.code(400);

      return { error: "Workspace name is required" };
    }

    const renamedWorkspace: WorkspaceSummary = {
      ...workspace,
      name,
      updatedAt: new Date().toISOString()
    };
    workspaces.set(renamedWorkspace.id, renamedWorkspace);

    return { workspace: renamedWorkspace };
  });

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/workspaces/:workspaceId/versions",
    async (request, reply) => {
      if (!workspaces.has(request.params.workspaceId)) {
        reply.code(404);

        return {
          workspaceId: request.params.workspaceId,
          versions: []
        };
      }

      return {
        workspaceId: request.params.workspaceId,
        versions: workspaceVersions.get(request.params.workspaceId) ?? []
      };
    }
  );

  app.post<{
    Body: { name?: unknown };
    Params: { workspaceId: string };
  }>("/api/v1/workspaces/:workspaceId/versions", async (request, reply) => {
    const name = normalizeRequiredName(request.body.name);

    if (!workspaces.has(request.params.workspaceId)) {
      reply.code(404);

      return { error: "Workspace not found" };
    }

    if (!name) {
      reply.code(400);

      return { error: "Version name is required" };
    }

    const versions = workspaceVersions.get(request.params.workspaceId) ?? [];
    const now = new Date().toISOString();
    const version: WorkspaceVersion = {
      id: `version-${versions.length + 1}-${slugifyWorkspaceId(name)}`,
      workspaceId: request.params.workspaceId,
      name,
      archivedAt: null,
      createdAt: now,
      updatedAt: now
    };
    workspaceVersions.set(request.params.workspaceId, [...versions, version]);

    reply.code(201);

    return { version };
  });

  app.patch<{
    Body: { name?: unknown };
    Params: { workspaceId: string; versionId: string };
  }>("/api/v1/workspaces/:workspaceId/versions/:versionId", async (request, reply) => {
    const name = normalizeRequiredName(request.body.name);
    const versions = workspaceVersions.get(request.params.workspaceId);

    if (!versions) {
      reply.code(404);

      return { error: "Workspace not found" };
    }

    if (!name) {
      reply.code(400);

      return { error: "Version name is required" };
    }

    const version = versions.find((item) => item.id === request.params.versionId);

    if (!version) {
      reply.code(404);

      return { error: "Version not found" };
    }

    const renamedVersion: WorkspaceVersion = {
      ...version,
      name,
      updatedAt: new Date().toISOString()
    };
    workspaceVersions.set(
      request.params.workspaceId,
      versions.map((item) => (item.id === renamedVersion.id ? renamedVersion : item))
    );

    return { version: renamedVersion };
  });

  app.post<{
    Params: { workspaceId: string; versionId: string };
  }>("/api/v1/workspaces/:workspaceId/versions/:versionId/archive", async (request, reply) => {
    const versions = workspaceVersions.get(request.params.workspaceId);

    if (!versions) {
      reply.code(404);

      return { error: "Workspace not found" };
    }

    const version = versions.find((item) => item.id === request.params.versionId);

    if (!version) {
      reply.code(404);

      return { error: "Version not found" };
    }

    const archivedVersion: WorkspaceVersion = {
      ...version,
      archivedAt: version.archivedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    workspaceVersions.set(
      request.params.workspaceId,
      versions.map((item) => (item.id === archivedVersion.id ? archivedVersion : item))
    );

    return { version: archivedVersion };
  });

  app.get<{
    Params: { workspaceId: string; taskId: string };
  }>("/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments", async (request) => {
    const workspaceAttachments = attachments.get(request.params.workspaceId);
    const taskAttachments = workspaceAttachments
      ? Array.from(workspaceAttachments.values()).filter(
          (attachment) =>
            attachment.taskId === request.params.taskId && attachment.deletedAt === null
        )
      : [];

    return {
      workspaceId: request.params.workspaceId,
      taskId: request.params.taskId,
      attachments: taskAttachments
    };
  });

  app.post<{
    Body: {
      checksum?: unknown;
      contentBase64?: unknown;
      fileName?: unknown;
      mimeType?: unknown;
      name?: unknown;
      size?: unknown;
    };
    Params: { workspaceId: string; taskId: string };
  }>("/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments", async (request, reply) => {
    const name = normalizeRequiredName(request.body.name);
    const fileName = normalizeRequiredName(request.body.fileName);
    const mimeType = normalizeRequiredName(request.body.mimeType);
    const size = normalizeAttachmentSize(request.body.size);
    const checksum =
      typeof request.body.checksum === "string" && request.body.checksum.trim()
        ? request.body.checksum.trim()
        : null;
    const contentBuffer = normalizeAttachmentContent(request.body.contentBase64);

    if (
      !name ||
      !fileName ||
      !mimeType ||
      size === null ||
      contentBuffer === null ||
      contentBuffer.byteLength !== size
    ) {
      reply.code(400);

      return { error: "Attachment metadata is invalid" };
    }

    // 检查附件大小限制
    if (size > maxAttachmentSize) {
      reply.code(413);

      return {
        error: `Attachment size (${(size / 1024 / 1024).toFixed(2)}MB) exceeds limit (${(maxAttachmentSize / 1024 / 1024).toFixed(0)}MB)`
      };
    }

    const workspaceAttachments =
      attachments.get(request.params.workspaceId) ?? new Map<string, TaskAttachment>();
    const now = new Date().toISOString();
    const id = `attachment-${workspaceAttachments.size + 1}-${slugifyWorkspaceId(fileName)}`;
    const storageId = `cloud:${request.params.workspaceId}:${request.params.taskId}:${id}`;
    const routePath = `/api/v1/workspaces/${encodeURIComponent(
      request.params.workspaceId
    )}/tasks/${encodeURIComponent(request.params.taskId)}/attachments/${encodeURIComponent(id)}`;

    // 计算附件checksum（优先使用客户端提供的checksum）
    const finalChecksum = checksum || calculateBufferChecksum(contentBuffer);

    const attachment: TaskAttachment = {
      id,
      workspaceId: request.params.workspaceId,
      taskId: request.params.taskId,
      name,
      fileName,
      mimeType,
      size,
      available: true,
      sourceType: "cloud",
      storageId,
      previewUrl: `${routePath}/preview`,
      downloadUrl: `${routePath}/download`,
      checksum: finalChecksum,
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };

    workspaceAttachments.set(attachment.id, attachment);
    attachments.set(request.params.workspaceId, workspaceAttachments);
    const workspaceAttachmentContents =
      attachmentContents.get(request.params.workspaceId) ?? new Map<string, Buffer>();
    workspaceAttachmentContents.set(attachment.id, contentBuffer);
    attachmentContents.set(request.params.workspaceId, workspaceAttachmentContents);

    try {
      persistAttachments(attachmentStorage, attachments, attachmentContents);
    } catch (error) {
      console.error("[Attachment Storage] 持久化失败:", error);
      // 不影响当前操作，但返回警告
    }

    reply.code(201);

    return { attachment };
  });

  app.get<{
    Params: { workspaceId: string; taskId: string; attachmentId: string };
  }>(
    "/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/preview",
    async (request, reply) => {
      return sendAttachmentContent(request.params, reply, attachments, attachmentContents, false);
    }
  );

  app.get<{
    Params: { workspaceId: string; taskId: string; attachmentId: string };
  }>(
    "/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/download",
    async (request, reply) => {
      return sendAttachmentContent(request.params, reply, attachments, attachmentContents, true);
    }
  );

  app.delete<{
    Params: { workspaceId: string; taskId: string; attachmentId: string };
  }>(
    "/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId",
    async (request, reply) => {
      const workspaceAttachments = attachments.get(request.params.workspaceId);
      const attachment = workspaceAttachments?.get(request.params.attachmentId);

      if (!workspaceAttachments || !attachment || attachment.taskId !== request.params.taskId) {
        reply.code(404);

        return { error: "Attachment not found" };
      }

      const deletedAttachment: TaskAttachment = {
        ...attachment,
        available: false,
        updatedAt: new Date().toISOString(),
        deletedAt: attachment.deletedAt ?? new Date().toISOString()
      };
      workspaceAttachments.set(deletedAttachment.id, deletedAttachment);

      try {
        persistAttachments(attachmentStorage, attachments, attachmentContents);
      } catch (error) {
        console.error("[Attachment Storage] 删除附件持久化失败:", error);
      }

      return { attachment: deletedAttachment };
    }
  );

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/workspaces/:workspaceId/attachments/integrity",
    async (request) => {
      const integrity = validateAttachmentIntegrity(
        attachmentStorage!,
        attachments,
        attachmentContents
      );

      return {
        workspaceId: request.params.workspaceId,
        integrity: {
          valid: integrity.valid,
          invalid: integrity.invalid,
          totalAttachments: Array.from(attachments.values()).reduce(
            (sum, ws) => sum + ws.size,
            0
          )
        }
      };
    }
  );

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/sync/snapshot/:workspaceId",
    async (request): Promise<SnapshotResponse> => {
      const workspaceTasks = store.get(request.params.workspaceId);
      const tasks = workspaceTasks ? Array.from(workspaceTasks.values()) : [];
      const cursor = formatCursor(
        request.params.workspaceId,
        cursors.get(request.params.workspaceId) ?? 0
      );

      return createSnapshotResponse(request.params.workspaceId, tasks, cursor);
    }
  );

  app.post<{ Body: UpsertRequest }>(
    "/api/v1/sync/upsert",
    {
      schema: {
        body: {
          type: "object",
          required: ["workspaceId", "messages"],
          additionalProperties: false,
          properties: {
            workspaceId: { type: "string" },
            messages: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "channel",
                  "action",
                  "workspaceId",
                  "entityType",
                  "entityId",
                  "createdAt",
                  "payload"
                ],
                properties: {
                  channel: {
                    type: "string",
                    enum: [...SYNC_CHANNELS]
                  },
                  action: {
                    type: "string",
                    enum: ["upsert"]
                  },
                  workspaceId: { type: "string" },
                  entityType: {
                    type: "string",
                    const: "task"
                  },
                  entityId: { type: "string" },
                  createdAt: { type: "string" },
                  payload: {
                    type: "object",
                    additionalProperties: false,
                    required: [
                      "id",
                      "workspaceId",
                      "title",
                      "priority",
                      "status",
                      "pinned",
                      "sortIndex",
                      "assigneeId",
                      "assigneeName",
                      "versionId",
                      "versionName",
                      "attachmentCount",
                      "hasAlert",
                      "updatedAt"
                    ],
                    properties: {
                      id: { type: "string" },
                      workspaceId: { type: "string" },
                      title: { type: "string" },
                      priority: { type: "string", enum: [...TASK_PRIORITIES] },
                      status: {
                        type: "string",
                        enum: [...TASK_STATUSES]
                      },
                      pinned: { type: "boolean" },
                      sortIndex: { type: "integer", minimum: 0 },
                      assigneeId: { type: ["string", "null"] },
                      assigneeName: { type: ["string", "null"] },
                      versionId: { type: ["string", "null"] },
                      versionName: { type: ["string", "null"] },
                      attachmentCount: { type: "integer", minimum: 0 },
                      hasAlert: { type: "boolean" },
                      updatedAt: { type: "string", format: "date-time" }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    async (request, reply): Promise<UpsertResponse> => {
      if (request.body.messages.length === 0) {
        reply.code(400);

        return {
          accepted: [],
          cursor: formatCursor(request.body.workspaceId, cursors.get(request.body.workspaceId) ?? 0)
        };
      }

      const liveWorkspaceTasks = store.get(request.body.workspaceId) ?? new Map<string, TaskRecord>();
      const nextWorkspaceTasks = new Map(liveWorkspaceTasks);
      const accepted: string[] = [];

      for (const message of request.body.messages as UpsertMessage[]) {
        if (
          !hasOnlyTaskPayloadProperties(message.payload as TaskRecord & Record<string, unknown>) ||
          !isConsistentUpsertMessage(request.body.workspaceId, message)
        ) {
          reply.code(400);

          return {
            accepted: [],
            cursor: formatCursor(request.body.workspaceId, cursors.get(request.body.workspaceId) ?? 0)
          };
        }

        nextWorkspaceTasks.set(message.payload.id, message.payload);
        accepted.push(message.entityId || message.payload.id);
      }

      store.set(request.body.workspaceId, nextWorkspaceTasks);
      const nextCursorValue = (cursors.get(request.body.workspaceId) ?? 0) + 1;
      cursors.set(request.body.workspaceId, nextCursorValue);
      persistTasks(taskStorage, store, cursors);

      reply.code(200);

      return {
        accepted,
        cursor: formatCursor(request.body.workspaceId, nextCursorValue)
      };
    }
  );

  app.post<{ Body: DeleteRequest }>(
    "/api/v1/sync/delete",
    {
      schema: {
        body: {
          type: "object",
          required: ["workspaceId", "messages"],
          additionalProperties: false,
          properties: {
            workspaceId: { type: "string" },
            messages: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "channel",
                  "action",
                  "workspaceId",
                  "entityType",
                  "entityId",
                  "createdAt",
                  "payload"
                ],
                properties: {
                  channel: {
                    type: "string",
                    enum: [...SYNC_CHANNELS]
                  },
                  action: {
                    type: "string",
                    enum: ["delete"]
                  },
                  workspaceId: { type: "string" },
                  entityType: {
                    type: "string",
                    const: "task"
                  },
                  entityId: { type: "string" },
                  createdAt: { type: "string" },
                  payload: {
                    type: "null"
                  }
                }
              }
            }
          }
        }
      }
    },
    async (request, reply): Promise<UpsertResponse> => {
      if (request.body.messages.length === 0) {
        reply.code(400);

        return {
          accepted: [],
          cursor: formatCursor(request.body.workspaceId, cursors.get(request.body.workspaceId) ?? 0)
        };
      }

      const liveWorkspaceTasks = store.get(request.body.workspaceId) ?? new Map<string, TaskRecord>();
      const nextWorkspaceTasks = new Map(liveWorkspaceTasks);
      const accepted: string[] = [];

      for (const message of request.body.messages as DeleteMessage[]) {
        if (!isConsistentDeleteMessage(request.body.workspaceId, message)) {
          reply.code(400);

          return {
            accepted: [],
            cursor: formatCursor(request.body.workspaceId, cursors.get(request.body.workspaceId) ?? 0)
          };
        }

        nextWorkspaceTasks.delete(message.entityId);
        accepted.push(message.entityId);
      }

      store.set(request.body.workspaceId, nextWorkspaceTasks);
      const nextCursorValue = (cursors.get(request.body.workspaceId) ?? 0) + 1;
      cursors.set(request.body.workspaceId, nextCursorValue);
      persistTasks(taskStorage, store, cursors);

      reply.code(200);

      return {
        accepted,
        cursor: formatCursor(request.body.workspaceId, nextCursorValue)
      };
    }
  );

  return app;
}

function formatCursor(workspaceId: string, value: number): string {
  return `${workspaceId}:${value}`;
}

function createSeedWorkspace(
  id: string,
  name: string,
  createdByName: string,
  timestamp: string
): WorkspaceSummary {
  return {
    id,
    name,
    createdByName,
    adminSecretHash: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

function createSeedVersion(
  id: string,
  workspaceId: string,
  name: string,
  timestamp: string
): WorkspaceVersion {
  return {
    id,
    workspaceId,
    name,
    archivedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

function createCurrentAssignmentTarget(
  workspaceId: string,
  name: string
): AssignmentTarget {
  return {
    id: "me",
    workspaceId,
    name,
    kind: "self",
    source: "cloud",
    clientType: "browser",
    online: true,
    lastSeenAt: new Date().toISOString(),
    isCurrent: true,
    sortOrder: 0
  };
}

function normalizeRequiredName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalizedValue = value.trim();
  return normalizedValue ? normalizedValue : null;
}

function normalizeAttachmentSize(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }

  return value;
}

function normalizeAttachmentContent(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }

  const normalizedValue = value.trim();

  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalizedValue) || normalizedValue.length % 4 !== 0) {
    return null;
  }

  try {
    const content = Buffer.from(normalizedValue, "base64");

    if (content.toString("base64") !== normalizedValue) {
      return null;
    }

    return content;
  } catch {
    return null;
  }
}

interface TaskStorage {
  indexPath: string;
}

interface PersistedTaskWorkspace {
  cursor: number;
  tasks: TaskRecord[];
  workspaceId: string;
}

function createTaskStorage(storageDir: string): TaskStorage {
  mkdirSync(storageDir, { recursive: true });

  return {
    indexPath: join(storageDir, "tasks.json")
  };
}

function loadPersistedTasks(
  storage: TaskStorage,
  store: TaskStore,
  cursors: CursorStore
) {
  if (!existsSync(storage.indexPath)) {
    return;
  }

  const workspaces = parsePersistedTaskWorkspaces(readFileSync(storage.indexPath, "utf8"));

  for (const workspace of workspaces) {
    store.set(
      workspace.workspaceId,
      new Map(workspace.tasks.map((task) => [task.id, task]))
    );
    cursors.set(workspace.workspaceId, workspace.cursor);
  }
}

function persistTasks(
  storage: TaskStorage | null,
  store: TaskStore,
  cursors: CursorStore
) {
  if (!storage) {
    return;
  }

  const workspaceIds = new Set([...store.keys(), ...cursors.keys()]);
  const workspaces = [...workspaceIds].map<PersistedTaskWorkspace>((workspaceId) => ({
    workspaceId,
    cursor: cursors.get(workspaceId) ?? 0,
    tasks: [...(store.get(workspaceId)?.values() ?? [])]
  }));

  writeFileSync(storage.indexPath, `${JSON.stringify({ workspaces }, null, 2)}\n`);
}

function parsePersistedTaskWorkspaces(rawValue: string): PersistedTaskWorkspace[] {
  try {
    const parsedValue = JSON.parse(rawValue) as unknown;

    if (!parsedValue || typeof parsedValue !== "object") {
      return [];
    }

    const workspaces = (parsedValue as { workspaces?: unknown }).workspaces;

    if (!Array.isArray(workspaces)) {
      return [];
    }

    return workspaces.filter(isPersistedTaskWorkspace);
  } catch {
    return [];
  }
}

function isPersistedTaskWorkspace(value: unknown): value is PersistedTaskWorkspace {
  if (!value || typeof value !== "object") {
    return false;
  }

  const workspace = value as Partial<PersistedTaskWorkspace>;

  return (
    typeof workspace.workspaceId === "string" &&
    typeof workspace.cursor === "number" &&
    Number.isInteger(workspace.cursor) &&
    workspace.cursor >= 0 &&
    Array.isArray(workspace.tasks) &&
    workspace.tasks.every(isPersistedTaskRecord)
  );
}

function isPersistedTaskRecord(value: unknown): value is TaskRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const task = value as Partial<TaskRecord>;

  return (
    typeof task.id === "string" &&
    typeof task.workspaceId === "string" &&
    typeof task.title === "string" &&
    typeof task.priority === "string" &&
    typeof task.status === "string" &&
    typeof task.pinned === "boolean" &&
    typeof task.sortIndex === "number" &&
    typeof task.attachmentCount === "number" &&
    typeof task.hasAlert === "boolean" &&
    typeof task.updatedAt === "string"
  );
}

interface AttachmentStorage {
  contentDir: string;
  indexPath: string;
}

interface PersistedAttachmentRecord {
  attachment: TaskAttachment;
  contentFileName: string;
}

function createAttachmentStorage(storageDir: string): AttachmentStorage {
  const contentDir = join(storageDir, "contents");
  mkdirSync(contentDir, { recursive: true });

  return {
    contentDir,
    indexPath: join(storageDir, "attachments.json")
  };
}

function loadPersistedAttachments(
  storage: AttachmentStorage,
  attachments: AttachmentStore,
  attachmentContents: AttachmentContentStore
) {
  if (!existsSync(storage.indexPath)) {
    console.log(`[Attachment Storage] 索引文件不存在: ${storage.indexPath}`);
    return;
  }

  const records = parsePersistedAttachmentRecords(readFileSync(storage.indexPath, "utf8"));
  console.log(`[Attachment Storage] 从索引文件加载了 ${records.length} 条记录`);
  let loadedCount = 0;
  let corruptedCount = 0;

  for (const record of records) {
    const contentPath = join(storage.contentDir, record.contentFileName);

    if (!existsSync(contentPath)) {
      console.warn(`[Attachment Storage] 文件不存在: ${contentPath}`);
      corruptedCount++;
      continue;
    }

    try {
      const content = readFileSync(contentPath);

      // 验证文件大小与元数据一致
      if (content.length !== record.attachment.size) {
        console.warn(
          `[Attachment Storage] 文件大小不匹配: ${record.attachment.id} (期望: ${record.attachment.size}, 实际: ${content.length})`
        );
        corruptedCount++;
        continue;
      }

      const workspaceAttachments =
        attachments.get(record.attachment.workspaceId) ?? new Map<string, TaskAttachment>();
      workspaceAttachments.set(record.attachment.id, record.attachment);
      attachments.set(record.attachment.workspaceId, workspaceAttachments);

      const workspaceAttachmentContents =
        attachmentContents.get(record.attachment.workspaceId) ?? new Map<string, Buffer>();
      workspaceAttachmentContents.set(record.attachment.id, content);
      attachmentContents.set(record.attachment.workspaceId, workspaceAttachmentContents);
      loadedCount++;
    } catch (error) {
      console.error(
        `[Attachment Storage] 读取附件失败: ${record.attachment.id}`,
        error
      );
      corruptedCount++;
    }
  }

  console.log(
    `[Attachment Storage] 启动加载完成: ${loadedCount} 个附件已加载, ${corruptedCount} 个损坏`
  );
}

function persistAttachments(
  storage: AttachmentStorage | null,
  attachments: AttachmentStore,
  attachmentContents: AttachmentContentStore
) {
  if (!storage) {
    return;
  }

  const records: PersistedAttachmentRecord[] = [];

  for (const [workspaceId, workspaceAttachments] of attachments) {
    for (const attachment of workspaceAttachments.values()) {
      const content = attachmentContents.get(workspaceId)?.get(attachment.id);

      if (!content) {
        continue;
      }

      const contentFileName = formatAttachmentContentFileName(attachment);
      writeFileSync(join(storage.contentDir, contentFileName), content);
      records.push({
        attachment,
        contentFileName
      });
    }
  }

  writeFileSync(storage.indexPath, `${JSON.stringify(records, null, 2)}\n`);
}

function parsePersistedAttachmentRecords(rawValue: string): PersistedAttachmentRecord[] {
  try {
    const parsedValue = JSON.parse(rawValue) as unknown;

    if (!Array.isArray(parsedValue)) {
      return [];
    }

    return parsedValue.filter(isPersistedAttachmentRecord);
  } catch {
    return [];
  }
}

function isPersistedAttachmentRecord(value: unknown): value is PersistedAttachmentRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Partial<PersistedAttachmentRecord>;

  return (
    typeof record.contentFileName === "string" &&
    !!record.attachment &&
    typeof record.attachment === "object" &&
    typeof record.attachment.id === "string" &&
    typeof record.attachment.workspaceId === "string" &&
    typeof record.attachment.taskId === "string"
  );
}

function formatAttachmentContentFileName(attachment: TaskAttachment) {
  return [
    encodeURIComponent(attachment.workspaceId),
    encodeURIComponent(attachment.taskId),
    encodeURIComponent(attachment.id)
  ].join("__");
}

function sendAttachmentContent(
  params: { attachmentId: string; taskId: string; workspaceId: string },
  reply: {
    code: (statusCode: number) => unknown;
    header: (name: string, value: string) => unknown;
    send: (payload?: unknown) => unknown;
  },
  attachments: AttachmentStore,
  attachmentContents: AttachmentContentStore,
  asDownload: boolean
) {
  const attachment = attachments.get(params.workspaceId)?.get(params.attachmentId);
  const content = attachmentContents.get(params.workspaceId)?.get(params.attachmentId);

  if (
    !attachment ||
    !content ||
    attachment.taskId !== params.taskId ||
    attachment.deletedAt !== null
  ) {
    reply.code(404);
    return { error: "Attachment not found" };
  }

  reply.header("Content-Type", attachment.mimeType);

  if (asDownload) {
    reply.header(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`
    );
  }

  return reply.send(content);
}

function slugifyWorkspaceId(value: string): string {
  const slug = value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "workspace";
}

function isConsistentUpsertMessage(
  requestWorkspaceId: string,
  message: UpsertMessage
): boolean {
  return (
    requestWorkspaceId === message.workspaceId &&
    requestWorkspaceId === message.payload.workspaceId &&
    message.entityId === message.payload.id
  );
}

function isConsistentDeleteMessage(
  requestWorkspaceId: string,
  message: DeleteMessage
): boolean {
  return (
    requestWorkspaceId === message.workspaceId &&
    message.action === "delete" &&
    message.payload === null
  );
}

function hasOnlyTaskPayloadProperties(payload: Record<string, unknown>): boolean {
  return Object.keys(payload).every((key) => TASK_PAYLOAD_KEYS.has(key));
}

function applyLocalDevCorsHeaders(origin: string | undefined, reply: {
  header: (name: string, value: string) => unknown;
}): void {
  if (!origin || !isAllowedLocalDevOrigin(origin)) {
    return;
  }

  reply.header("Access-Control-Allow-Origin", origin);
  reply.header("Vary", "Origin");
  reply.header("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  reply.header(
    "Access-Control-Allow-Headers",
    "accept,content-type"
  );
}

function isAllowedLocalDevOrigin(origin: string): boolean {
  try {
    const parsedOrigin = new URL(origin);

    return (
      (parsedOrigin.protocol === "http:" || parsedOrigin.protocol === "https:") &&
      ["localhost", "127.0.0.1", "::1"].includes(parsedOrigin.hostname)
    );
  } catch {
    return false;
  }
}

const TASK_PAYLOAD_KEYS = new Set([
  "id",
  "workspaceId",
  "title",
  "priority",
  "status",
  "pinned",
  "sortIndex",
  "assigneeId",
  "assigneeName",
  "versionId",
  "versionName",
  "attachmentCount",
  "hasAlert",
  "updatedAt"
]);

function validateAttachmentIntegrity(
  storage: AttachmentStorage,
  attachments: AttachmentStore,
  attachmentContents: AttachmentContentStore
): { valid: number; invalid: string[] } {
  const result = { valid: 0, invalid: [] as string[] };

  for (const [workspaceId, workspaceAttachments] of attachments) {
    for (const [attachmentId, attachment] of workspaceAttachments) {
      try {
        const content = attachmentContents.get(workspaceId)?.get(attachmentId);

        if (!content) {
          result.invalid.push(attachmentId);
          continue;
        }

        // 验证文件大小
        if (content.length !== attachment.size) {
          result.invalid.push(attachmentId);
          continue;
        }

        // 验证checksum
        if (attachment.checksum) {
          const actualChecksum = calculateBufferChecksum(content);

          if (actualChecksum !== attachment.checksum) {
            result.invalid.push(attachmentId);
            continue;
          }
        }

        result.valid++;
      } catch {
        result.invalid.push(attachmentId);
      }
    }
  }

  return result;
}

function calculateBufferChecksum(buffer: Buffer): string {
  // 使用简单的hash算法，基于Buffer内容生成校验和
  let hash = 0;

  for (let i = 0; i < buffer.length; i++) {
    const char = buffer[i];
    // 确保char是数字类型
    if (typeof char === 'number') {
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
  }

  return hash.toString(36);
}

const isMainModule = process.argv[1]
  ? import.meta.url === new URL(`file://${process.argv[1]}`).href
  : false;

if (isMainModule) {
  const storageDir = process.env.TASKLIST_CLOUD_STORAGE_DIR;
  const maxAttachmentSize = process.env.TASKLIST_MAX_ATTACHMENT_SIZE
    ? parseInt(process.env.TASKLIST_MAX_ATTACHMENT_SIZE, 10)
    : undefined;

  const app = buildServer(
    storageDir
      ? {
          attachmentStorageDir: join(storageDir, "attachments"),
          taskStorageDir: join(storageDir, "tasks"),
          ...(maxAttachmentSize ? { maxAttachmentSize } : {})
        }
      : process.env.TASKLIST_ATTACHMENT_STORAGE_DIR
        ? {
            attachmentStorageDir: process.env.TASKLIST_ATTACHMENT_STORAGE_DIR,
            ...(maxAttachmentSize ? { maxAttachmentSize } : {})
          }
        : maxAttachmentSize
          ? { maxAttachmentSize }
          : {}
  );

  app
    .listen({
      host: "0.0.0.0",
      port: Number(process.env.PORT ?? 3000)
    })
    .catch(async (error) => {
      app.log.error(error);
      await app.close();
      process.exit(1);
    });
}
