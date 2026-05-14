import Fastify from "fastify";
import type { TaskUpsert } from "@tasklist/core";
import {
  createSnapshotResponse,
  type SyncSnapshotResponse,
  type SyncUpsertRequest,
  type SyncUpsertResponse
} from "@tasklist/sync";

type TaskStore = Map<string, Map<string, TaskUpsert>>;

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
                  "status",
                  "priority",
                  "tags",
                  "updatedAt"
                ],
                properties: {
                  id: { type: "string" },
                  workspaceId: { type: "string" },
                  title: { type: "string" },
                  description: { type: "string" },
                  status: { type: "string" },
                  priority: { type: "string" },
                  tags: {
                    type: "array",
                    items: { type: "string" }
                  },
                  updatedAt: { type: "string" },
                  completedAt: { type: "string" }
                }
              }
            }
          }
        }
      }
    },
    async (request, reply): Promise<SyncUpsertResponse> => {
      const workspaceTasks =
        store.get(request.body.workspaceId) ?? new Map<string, TaskUpsert>();

      for (const task of request.body.tasks) {
        workspaceTasks.set(task.id, task);
      }

      store.set(request.body.workspaceId, workspaceTasks);

      reply.code(202);

      return {
        workspaceId: request.body.workspaceId,
        accepted: request.body.tasks.length
      };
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
