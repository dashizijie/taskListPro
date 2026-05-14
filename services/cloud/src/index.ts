import Fastify from "fastify";
import type { TaskRecordUpsert } from "@tasklist/core";
import {
  createUpsertResponse,
  createSnapshotResponse,
  type SyncSnapshotResponse,
  type SyncUpsertRequest,
  type SyncUpsertResponse
} from "@tasklist/sync";

type TaskStore = Map<string, Map<string, TaskRecordUpsert>>;

export function buildServer() {
  const app = Fastify();
  const store: TaskStore = new Map();

  app.get("/health", async () => {
    return { ok: true };
  });

  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/sync/snapshot/:workspaceId",
    async (request): Promise<SyncSnapshotResponse> => {
      const workspaceTasks = store.get(request.params.workspaceId);
      const tasks = workspaceTasks ? Array.from(workspaceTasks.values()) : [];

      return createSnapshotResponse(request.params.workspaceId, tasks);
    }
  );

  app.post<{ Body: SyncUpsertRequest }>(
    "/api/v1/sync/upsert",
    {
      schema: {
        body: {
          type: "object",
          required: ["transport", "payload"],
          properties: {
            transport: {
              type: "object",
              required: ["kind", "version"],
              properties: {
                kind: { type: "string", const: "http" },
                version: { type: "number" }
              }
            },
            payload: {
              type: "object",
              required: ["workspaceId", "tasks"],
              properties: {
                workspaceId: { type: "string" },
                tasks: {
                  type: "array",
                  items: {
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
                      priority: { type: "string" },
                      status: { type: "string" },
                      pinned: { type: "boolean" },
                      sortIndex: { type: "number" },
                      assigneeId: { type: "string" },
                      assigneeName: { type: "string" },
                      versionId: { type: "string" },
                      versionName: { type: "string" },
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
    async (request, reply): Promise<SyncUpsertResponse> => {
      const workspaceTasks =
        store.get(request.body.payload.workspaceId) ?? new Map<string, TaskRecordUpsert>();

      for (const task of request.body.payload.tasks) {
        workspaceTasks.set(task.id, task);
      }

      store.set(request.body.payload.workspaceId, workspaceTasks);

      reply.code(202);

      return createUpsertResponse(
        request.body.payload.workspaceId,
        request.body.payload.tasks.length
      );
    }
  );

  return app;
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
