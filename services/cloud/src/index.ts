import Fastify from "fastify";
import type { TaskRecord } from "@tasklist/core";
import {
  createSnapshotResponse,
  type SnapshotResponse,
  type SyncEnvelope,
  type UpsertRequest,
  type UpsertResponse
} from "@tasklist/sync";

type TaskStore = Map<string, Map<string, TaskRecord>>;
type CursorStore = Map<string, number>;

export function buildServer() {
  const app = Fastify();
  const store: TaskStore = new Map();
  const cursors: CursorStore = new Map();

  app.get("/health", async () => {
    return { ok: true };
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
          properties: {
            workspaceId: { type: "string" },
            messages: {
              type: "array",
              items: {
                type: "object",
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
                    enum: ["local", "lan", "cloud"]
                  },
                  action: {
                    type: "string",
                    enum: [
                      "snapshot",
                      "upsert",
                      "delete",
                      "reorder",
                      "presence",
                      "assignment"
                    ]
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
                      priority: { type: "string", enum: ["S", "A", "B", "C"] },
                      status: {
                        type: "string",
                        enum: ["todo", "doing", "done", "accepted"]
                      },
                      pinned: { type: "boolean" },
                      sortIndex: { type: "number" },
                      assigneeId: { type: ["string", "null"] },
                      assigneeName: { type: ["string", "null"] },
                      versionId: { type: ["string", "null"] },
                      versionName: { type: ["string", "null"] },
                      attachmentCount: { type: "number" },
                      hasAlert: { type: "boolean" },
                      updatedAt: { type: "string" }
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
      const workspaceTasks =
        store.get(request.body.workspaceId) ?? new Map<string, TaskRecord>();
      const accepted: string[] = [];

      for (const message of request.body.messages as SyncEnvelope[]) {
        workspaceTasks.set(message.payload.id, message.payload);
        accepted.push(message.entityId || message.payload.id);
      }

      store.set(request.body.workspaceId, workspaceTasks);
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
