// apps/desktop/src/lib/lanHostServer.ts
import fastify, { type FastifyInstance } from "fastify";

import type { DesktopDatabase } from "./database";
import type { TaskRecord } from "@tasklist/core";

interface LanHostServerOptions {
  database: DesktopDatabase;
  port?: number;
}

interface UpsertRequest {
  workspaceId: string;
  messages: Array<{
    channel: string;
    action: string;
    workspaceId: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    payload: TaskRecord;
  }>;
}

interface UpsertResponse {
  accepted: string[];
  cursor: string;
}

export class LanHostServer {
  private httpServer: FastifyInstance | null = null;
  private readonly database: DesktopDatabase;
  private readonly port: number;

  constructor(options: LanHostServerOptions) {
    this.database = options.database;
    this.port = options.port ?? 4010;
  }

  async start(): Promise<void> {
    if (this.httpServer) {
      throw new Error("LAN host server is already running");
    }

    const app = fastify({
      logger: true,
      trustProxy: true
    });

    // Health check endpoint
    app.get("/health", async () => ({
      ok: true,
      service: "tasklist-lan-host",
      port: this.port
    }));

    // 快照API - 获取工作区任务快照
    app.get<{ Params: { workspaceId: string } }>("/api/v1/sync/snapshot/:workspaceId", async (request) => {
      const { workspaceId } = request.params;
      const tasks = await this.database.listTasks(workspaceId);
      
      return {
        workspaceId,
        cursor: `lan:${Date.now()}`,
        tasks: tasks.map(task => ({
          id: task.id,
          workspaceId: task.workspaceId,
          title: task.title,
          priority: task.priority,
          status: task.status,
          pinned: task.pinned,
          sortIndex: task.sortIndex,
          assigneeId: task.assigneeId,
          assigneeName: task.assigneeName,
          versionId: task.versionId,
          versionName: task.versionName,
          attachmentCount: task.attachmentCount,
          hasAlert: task.hasAlert,
          updatedAt: task.updatedAt
        }))
      };
    });

    // Upsert API - 接收任务变更
    app.post<{ Body: UpsertRequest }>("/api/v1/sync/upsert", async (request, reply) => {
      const upsertRequest = request.body as UpsertRequest;
      
      try {
        const accepted: string[] = [];
        
        for (const message of upsertRequest.messages) {
          if (message.entityType === "task") {
            const taskRecord: TaskRecord = message.payload;
            await this.database.upsertTask(taskRecord, {
              dirty: false,
              lastSyncedAt: new Date().toISOString()
            });
            accepted.push(message.entityId);
          }
        }

        return {
          accepted,
          cursor: `lan:${Date.now()}`
        };
      } catch (error) {
        console.error("LAN host upsert error:", error);
        reply.code(500);
        return { error: "Internal server error" };
      }
    });

    this.httpServer = app;
    
    return new Promise((resolve, reject) => {
      this.httpServer!.listen({ port: this.port, host: "0.0.0.0" }, (err) => {
        if (err) {
          reject(err);
        } else {
          console.log(`LAN host server listening on port ${this.port}`);
          resolve();
        }
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.httpServer) {
      return;
    }

    await this.httpServer.close();
    this.httpServer = null;
    console.log("LAN host server stopped");
  }

  isRunning(): boolean {
    return this.httpServer !== null;
  }

  getPort(): number | null {
    return this.httpServer ? this.port : null;
  }
}