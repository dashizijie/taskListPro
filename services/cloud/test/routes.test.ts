import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";

import { buildServer } from "../src/index.js";

describe("cloud routes", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildServer();
  });

  afterEach(async () => {
    await app.close();
  });

  it("returns a health response", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });

  it("stores task upserts in memory and serves snapshots by workspace", async () => {
    const upsertResponse = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        workspaceId: "ws-1",
        tasks: [
          {
            id: "task-1",
            workspaceId: "ws-1",
            title: "Sync this task",
            status: "todo",
            priority: "medium",
            tags: ["sync"],
            updatedAt: "2026-05-14T10:00:00.000Z"
          }
        ]
      }
    });

    expect(upsertResponse.statusCode).toBe(202);
    expect(upsertResponse.json()).toEqual({
      accepted: 1,
      workspaceId: "ws-1"
    });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      workspaceId: "ws-1",
      tasks: [
        {
          id: "task-1",
          workspaceId: "ws-1",
          title: "Sync this task",
          status: "todo",
          priority: "medium",
          tags: ["sync"],
          updatedAt: "2026-05-14T10:00:00.000Z"
        }
      ],
      serverTime: "2026-05-14T10:00:00.000Z"
    });
  });
});
