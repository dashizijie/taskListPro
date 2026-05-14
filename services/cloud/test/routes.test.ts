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
        transport: {
          kind: "http",
          version: 1
        },
        payload: {
          workspaceId: "ws-1",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-1",
              title: "Sync this task",
              priority: "medium",
              status: "todo",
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
        }
      }
    });

    expect(upsertResponse.statusCode).toBe(202);
    expect(upsertResponse.json()).toEqual({
      transport: {
        kind: "http",
        version: 1
      },
      result: {
        accepted: 1,
        workspaceId: "ws-1"
      }
    });

    const snapshotResponse = await app.inject({
      method: "GET",
      url: "/api/v1/sync/snapshot/ws-1"
    });

    expect(snapshotResponse.statusCode).toBe(200);
    expect(snapshotResponse.json()).toEqual({
      transport: {
        kind: "http",
        version: 1
      },
      snapshot: {
        workspaceId: "ws-1",
        tasks: [
          {
            id: "task-1",
            workspaceId: "ws-1",
            title: "Sync this task",
            priority: "medium",
            status: "todo",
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
        ],
        serverTime: "2026-05-14T10:00:00.000Z"
      }
    });
  });

  it("rejects upserts that do not match the shared task payload shape", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/sync/upsert",
      payload: {
        transport: {
          kind: "http",
          version: 1
        },
        payload: {
          workspaceId: "ws-1",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-1",
              title: "Incomplete task",
              priority: "medium",
              status: "todo",
              updatedAt: "2026-05-14T10:00:00.000Z"
            }
          ]
        }
      }
    });

    expect(response.statusCode).toBe(400);
  });
});
