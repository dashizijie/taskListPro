import Fastify from "fastify";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type AssignmentTarget,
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

export function buildServer() {
  const app = Fastify({
    ajv: {
      customOptions: {
        removeAdditional: false
      }
    }
  });
  const store: TaskStore = new Map();
  const cursors: CursorStore = new Map();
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

const isMainModule = process.argv[1]
  ? import.meta.url === new URL(`file://${process.argv[1]}`).href
  : false;

if (isMainModule) {
  const app = buildServer();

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
