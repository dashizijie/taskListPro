import Fastify from "fastify";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type AssignmentTarget,
  type TaskRecord,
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
