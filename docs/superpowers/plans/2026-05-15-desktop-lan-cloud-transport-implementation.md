# Desktop LAN/Cloud Transport Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Desktop sync through a selectable Cloud or LAN transport while keeping the SQLite-backed local-first flow and top-left status labels real.

**Architecture:** Add a small transport layer under the existing sync engine. `AppShell` chooses a transport from explicit desktop config, `syncEngine` consumes that transport, SQLite persists `LAN` as a successful channel, and `useWorkbenchController` derives `LOCAL / LAN / CLOUD` labels from sync results plus in-flight state.

**Tech Stack:** React, TypeScript, Vite, Tauri v2, SQLite via `@tauri-apps/plugin-sql`, Vitest, Testing Library, `@tasklist/sync`

---

## Current Repo Reality

- `apps/desktop` already has a real local database, startup hydration, and serialized sync orchestration.
- `apps/desktop/src/lib/cloudSyncClient.ts` already knows how to call the shared Cloud `snapshot` and `upsert` endpoints.
- `packages/sync` already defines `channel` values `local / lan / cloud`.
- `apps/desktop/src/state/useWorkbenchController.ts` already owns local mutation orchestration and sync status derivation.
- The missing piece is a transport seam and a real `LAN` success path.

## Scope For This Plan

This plan builds:

- a reusable Desktop transport abstraction
- Cloud and LAN transports that speak the same sync endpoint contract
- transport-aware sync engine wiring
- persisted `LAN` success state
- controller labels for `连接中 / 同步中 / 已同步 / 局域网在线 / 离线待同步 / 同步失败`
- Desktop bootstrap selection from explicit config or environment

This plan does not add:

- LAN discovery
- LAN pairing or authentication UI
- a LAN host server
- attachment transport
- a new settings screen

### Task 1: Add Desktop Sync Transports And Wire AppShell To A Configured Transport

**Files:**
- Create: `apps/desktop/src/lib/syncTransport.ts`
- Create: `apps/desktop/src/lib/syncTransport.test.ts`
- Modify: `apps/desktop/src/app/AppShell.tsx`

- [ ] **Step 1: Write the failing transport tests**

```ts
// apps/desktop/src/lib/syncTransport.test.ts
import { describe, expect, it, vi } from "vitest";

import type { SnapshotResponse, UpsertRequest } from "@tasklist/sync";

import {
  createCloudTransport,
  createLanTransport,
  resolveDesktopTransport
} from "./syncTransport";

describe("desktop sync transport", () => {
  it("sends cloud requests to the cloud base url", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:1",
          tasks: []
        }) satisfies SnapshotResponse
    });

    const transport = createCloudTransport({
      baseUrl: "http://localhost:3000",
      fetchImpl: fetchMock
    });

    await transport.fetchSnapshot("ws-desktop");
    await transport.pushDirtyTasks({
      workspaceId: "ws-desktop",
      messages: [
        {
          channel: "cloud",
          action: "upsert",
          workspaceId: "ws-desktop",
          entityType: "task",
          entityId: "task-1",
          createdAt: "2026-05-14T13:00:00.000Z",
          payload: {
            id: "task-1",
            workspaceId: "ws-desktop",
            title: "同步任务",
            priority: "C",
            status: "todo",
            pinned: false,
            sortIndex: 10,
            assigneeId: "me",
            assigneeName: "我",
            versionId: null,
            versionName: null,
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-14T13:00:00.000Z"
          }
        }
      ]
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:3000/api/v1/sync/snapshot/ws-desktop"
    );

    const upsertCall = fetchMock.mock.calls[1];
    expect(upsertCall?.[0]).toBe("http://localhost:3000/api/v1/sync/upsert");
    const requestBody = JSON.parse(String(upsertCall?.[1]?.body)) as UpsertRequest;
    expect(requestBody.messages[0]?.channel).toBe("cloud");
  });

  it("sends lan requests to the lan base url", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:2",
          tasks: []
        }) satisfies SnapshotResponse
    });

    const transport = createLanTransport({
      baseUrl: "http://127.0.0.1:4010",
      fetchImpl: fetchMock
    });

    await transport.fetchSnapshot("ws-desktop");
    await transport.pushDirtyTasks({
      workspaceId: "ws-desktop",
      messages: [
        {
          channel: "lan",
          action: "upsert",
          workspaceId: "ws-desktop",
          entityType: "task",
          entityId: "task-1",
          createdAt: "2026-05-14T13:00:00.000Z",
          payload: {
            id: "task-1",
            workspaceId: "ws-desktop",
            title: "同步任务",
            priority: "C",
            status: "todo",
            pinned: false,
            sortIndex: 10,
            assigneeId: "me",
            assigneeName: "我",
            versionId: null,
            versionName: null,
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-14T13:00:00.000Z"
          }
        }
      ]
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:4010/api/v1/sync/snapshot/ws-desktop"
    );

    const upsertCall = fetchMock.mock.calls[1];
    expect(upsertCall?.[0]).toBe("http://127.0.0.1:4010/api/v1/sync/upsert");
    const requestBody = JSON.parse(String(upsertCall?.[1]?.body)) as UpsertRequest;
    expect(requestBody.messages[0]?.channel).toBe("lan");
  });

  it("resolves lan when the desktop sync mode is lan", () => {
    const transport = resolveDesktopTransport({
      mode: "lan",
      cloudBaseUrl: "http://localhost:3000",
      lanBaseUrl: "http://127.0.0.1:4010",
      fetchImpl: vi.fn()
    });

    expect(transport.channel).toBe("lan");
  });
});
```

- [ ] **Step 2: Run the transport tests and verify they fail because the module does not exist**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/syncTransport.test.ts
```

Expected: `FAIL` with an import error for `./syncTransport`

- [ ] **Step 3: Implement the transport layer and wire AppShell to it**

```ts
// apps/desktop/src/lib/syncTransport.ts
import type { SnapshotResponse, UpsertRequest, UpsertResponse } from "@tasklist/sync";

import { fetchSnapshot, pushDirtyTasks } from "./cloudSyncClient";

export type DesktopSyncMode = "cloud" | "lan";
export type DesktopRemoteChannel = "cloud" | "lan";

export interface SyncTransport {
  channel: DesktopRemoteChannel;
  fetchSnapshot(workspaceId: string): Promise<SnapshotResponse>;
  pushDirtyTasks(request: UpsertRequest): Promise<UpsertResponse>;
}

export function createCloudTransport(options?: {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): SyncTransport {
  return {
    channel: "cloud",
    fetchSnapshot: (workspaceId) =>
      fetchSnapshot(workspaceId, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      }),
    pushDirtyTasks: (request) =>
      pushDirtyTasks(request, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      })
  };
}

export function createLanTransport(options?: {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): SyncTransport {
  return {
    channel: "lan",
    fetchSnapshot: (workspaceId) =>
      fetchSnapshot(workspaceId, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      }),
    pushDirtyTasks: (request) =>
      pushDirtyTasks(request, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      })
  };
}

export function resolveDesktopTransport(config: {
  mode: DesktopSyncMode;
  cloudBaseUrl: string;
  lanBaseUrl: string;
  fetchImpl?: typeof fetch;
}): SyncTransport {
  return config.mode === "lan"
    ? createLanTransport({
        baseUrl: config.lanBaseUrl,
        fetchImpl: config.fetchImpl
      })
    : createCloudTransport({
        baseUrl: config.cloudBaseUrl,
        fetchImpl: config.fetchImpl
      });
}
```

```ts
// apps/desktop/src/app/AppShell.tsx
const syncTransport = resolveDesktopTransport({
  mode:
    import.meta.env.VITE_DESKTOP_SYNC_TRANSPORT === "lan" ? "lan" : "cloud",
  cloudBaseUrl:
    import.meta.env.VITE_DESKTOP_CLOUD_BASE_URL ?? "http://localhost:3000",
  lanBaseUrl:
    import.meta.env.VITE_DESKTOP_LAN_BASE_URL ?? "http://127.0.0.1:4010",
  fetchImpl: fetch
});

const syncEngine = createSyncEngine({
  database,
  transport: syncTransport,
  now: () => new Date().toISOString()
});
```

- [ ] **Step 4: Run the transport tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/syncTransport.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the transport layer**

```bash
git add apps/desktop/src/app/AppShell.tsx apps/desktop/src/lib/syncTransport.ts apps/desktop/src/lib/syncTransport.test.ts
git commit -m "feat: add desktop cloud and lan transports"
```

### Task 2: Expand Sync State Channel Persistence And Make SyncEngine Transport-Aware

**Files:**
- Modify: `apps/desktop/src/lib/database.ts`
- Modify: `apps/desktop/src/lib/database.test.ts`
- Modify: `apps/desktop/src/lib/syncEngine.ts`
- Modify: `apps/desktop/src/lib/syncEngine.test.ts`

- [ ] **Step 1: Write the failing database and sync-engine tests**

```ts
// apps/desktop/src/lib/database.test.ts
it("stores LAN as a successful sync channel", async () => {
  const executor = createMemorySqlExecutor();
  const database = createDesktopDatabase(executor);

  await database.initialize();
  await database.writeSyncState({
    workspaceId: "ws-desktop",
    lastCursor: "ws-desktop:8",
    lastSyncAt: "2026-05-14T12:35:00.000Z",
    lastSyncError: null,
    lastSuccessfulChannel: "LAN"
  });

  expect(await database.readSyncState("ws-desktop")).toEqual<PersistedSyncState>({
    workspaceId: "ws-desktop",
    lastCursor: "ws-desktop:8",
    lastSyncAt: "2026-05-14T12:35:00.000Z",
    lastSyncError: null,
    lastSuccessfulChannel: "LAN"
  });
});
```

```ts
// apps/desktop/src/lib/syncEngine.test.ts
it("uses the configured LAN transport and persists LAN as the successful channel", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });

  const transport = {
    channel: "lan" as const,
    fetchSnapshot: vi.fn().mockResolvedValue({
      workspaceId: "ws-desktop",
      cursor: "ws-desktop:9",
      tasks: [localTask]
    }),
    pushDirtyTasks: vi.fn().mockResolvedValue({
      accepted: ["task-1"],
      cursor: "ws-desktop:8"
    })
  };

  const engine = createSyncEngine({
    database,
    transport,
    now: () => "2026-05-14T13:10:00.000Z"
  });

  const result = await engine.syncWorkspace("ws-desktop");

  expect(transport.pushDirtyTasks).toHaveBeenCalledWith({
    workspaceId: "ws-desktop",
    messages: [
      expect.objectContaining({
        channel: "lan",
        entityId: "task-1"
      })
    ]
  });
  expect(result.syncState.lastSuccessfulChannel).toBe("LAN");
});
```

- [ ] **Step 2: Run the database and sync-engine tests and verify they fail on `LAN`**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/database.test.ts src/lib/syncEngine.test.ts
```

Expected: `FAIL` because the persisted sync state type and sync engine still reject or ignore `LAN`

- [ ] **Step 3: Implement the `LAN` channel expansion and transport-aware sync engine**

```ts
// apps/desktop/src/lib/database.ts
export interface PersistedSyncState {
  workspaceId: string;
  lastCursor: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  lastSuccessfulChannel: "LOCAL" | "LAN" | "CLOUD" | null;
}

function syncStateRowFromParams(params: unknown[]): SyncStateRow {
  const [workspaceId, lastCursor, lastSyncAt, lastSyncError, lastSuccessfulChannel] =
    params;

  if (
    typeof workspaceId !== "string" ||
    (lastSuccessfulChannel !== null &&
      lastSuccessfulChannel !== "LOCAL" &&
      lastSuccessfulChannel !== "LAN" &&
      lastSuccessfulChannel !== "CLOUD")
  ) {
    throw new Error("last_successful_channel is invalid");
  }

  return {
    workspace_id: workspaceId,
    last_cursor: stringOrNull(lastCursor),
    last_sync_at: stringOrNull(lastSyncAt),
    last_sync_error: stringOrNull(lastSyncError),
    last_successful_channel: lastSuccessfulChannel
  };
}
```

```ts
// apps/desktop/src/lib/syncEngine.ts
import type { SyncTransport } from "./syncTransport";

export function createSyncEngine(deps: {
  database: DesktopDatabase;
  transport: SyncTransport;
  now: () => string;
}): SyncEngine {
  return {
    async syncWorkspace(workspaceId: string) {
      const dirtyTasks = await deps.database.listDirtyTasks(workspaceId);
      let latestCursor =
        (await deps.database.readSyncState(workspaceId))?.lastCursor ?? null;
      let latestSuccessfulChannel: PersistedSyncState["lastSuccessfulChannel"] = null;

      try {
        if (dirtyTasks.length > 0) {
          const messages = dirtyTasks.map<UpsertMessage>((task) => ({
            channel: deps.transport.channel,
            action: "upsert",
            workspaceId,
            entityType: "task",
            entityId: task.id,
            createdAt: deps.now(),
            payload: stripPersistenceFields(task)
          }));

          const upsertResponse = await deps.transport.pushDirtyTasks({
            workspaceId,
            messages
          });
          latestCursor = upsertResponse.cursor;
          latestSuccessfulChannel =
            deps.transport.channel === "lan" ? "LAN" : "CLOUD";

          await deps.database.markTasksSynced(upsertResponse.accepted, deps.now());
        }

        const snapshot = await deps.transport.fetchSnapshot(workspaceId);
        latestCursor = snapshot.cursor;
        latestSuccessfulChannel =
          deps.transport.channel === "lan" ? "LAN" : "CLOUD";
        const localTasks = await deps.database.listTasks(workspaceId);
        const mergedTasks = mergeTasks(localTasks, snapshot.tasks);
        await deps.database.replaceTasks(workspaceId, mergedTasks);

        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: latestCursor,
          lastSyncAt: deps.now(),
          lastSyncError: null,
          lastSuccessfulChannel: latestSuccessfulChannel
        };

        await deps.database.writeSyncState(syncState);

        return {
          tasks: mergedTasks,
          syncState
        };
      } catch (error) {
        const previousSyncState = await deps.database.readSyncState(workspaceId);
        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: latestCursor ?? previousSyncState?.lastCursor ?? null,
          lastSyncAt: previousSyncState?.lastSyncAt ?? null,
          lastSyncError:
            error instanceof Error ? error.message : "unknown sync error",
          lastSuccessfulChannel:
            latestSuccessfulChannel ?? previousSyncState?.lastSuccessfulChannel ?? null
        };

        await deps.database.writeSyncState(syncState);

        return {
          tasks: await deps.database.listTasks(workspaceId),
          syncState
        };
      }
    }
  };
}
```

- [ ] **Step 4: Run the database and sync-engine tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/database.test.ts src/lib/syncEngine.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the channel and sync-engine update**

```bash
git add apps/desktop/src/lib/database.ts apps/desktop/src/lib/database.test.ts apps/desktop/src/lib/syncEngine.ts apps/desktop/src/lib/syncEngine.test.ts
git commit -m "feat: support lan sync state in desktop"
```

### Task 3: Derive Bootstrapping, Syncing, And LAN Status Labels In The Controller

**Files:**
- Modify: `apps/desktop/src/state/useWorkbenchController.ts`
- Modify: `apps/desktop/src/state/useWorkbenchController.test.tsx`

- [ ] **Step 1: Write the failing controller tests**

```tsx
// apps/desktop/src/state/useWorkbenchController.test.tsx
function ControllerHarness(props: {
  database: ReturnType<typeof createDesktopDatabase>;
  renameTaskId?: string;
  syncWorkspace: (workspaceId: string) => Promise<SyncResult>;
}) {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "设计实验室",
    database: props.database,
    syncWorkspace: props.syncWorkspace,
    now: () => "2026-05-14T14:00:00.000Z"
  });

  return (
    <div>
      <span>{controller.state.channel}</span>
      <span>{controller.state.syncLabel}</span>
      <button onClick={() => void controller.actions.createTask("编写同步说明")}>
        Create
      </button>
      <button
        onClick={() => {
          if (props.renameTaskId) {
            void controller.actions.updateTaskTitle(props.renameTaskId, "已重命名任务");
          }
        }}
      >
        Rename
      </button>
      {controller.state.tasks.map((task) => (
        <p key={task.id}>{task.title}</p>
      ))}
    </div>
  );
}

it("shows 局域网在线 after a successful LAN sync", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  const syncWorkspace = vi.fn().mockResolvedValue({
    tasks: [],
    syncState: {
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:1",
      lastSyncAt: "2026-05-14T14:01:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "LAN"
    }
  });

  render(
    <ControllerHarness database={database} syncWorkspace={syncWorkspace} />
  );

  expect(screen.getByText("连接中")).toBeInTheDocument();

  await screen.findByText("LAN");
  await screen.findByText("局域网在线");
});

it("shows 同步中 while a follow-up sync is in flight", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  await database.upsertTask(
    {
      id: "task-1",
      workspaceId: "ws-desktop",
      title: "已有任务",
      priority: "C",
      status: "todo",
      pinned: false,
      sortIndex: 10,
      assigneeId: "me",
      assigneeName: "我",
      versionId: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-14T14:00:00.000Z"
    },
    { dirty: false, lastSyncedAt: null }
  );

  const deferredSync = createDeferred<SyncResult>();
  const syncWorkspace = vi
    .fn()
    .mockResolvedValueOnce({
      tasks: await database.listTasks("ws-desktop"),
      syncState: {
        workspaceId: "ws-desktop",
        lastCursor: "ws-desktop:1",
        lastSyncAt: "2026-05-14T14:01:00.000Z",
        lastSyncError: null,
        lastSuccessfulChannel: "CLOUD"
      }
    })
    .mockImplementationOnce(() => deferredSync.promise);

  render(
    <ControllerHarness
      database={database}
      renameTaskId="task-1"
      syncWorkspace={syncWorkspace}
    />
  );

  await screen.findByText("已同步");

  fireEvent.click(screen.getByRole("button", { name: "Create" }));
  await screen.findByText("同步中");

  deferredSync.resolve({
    tasks: await database.listTasks("ws-desktop"),
    syncState: {
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T14:02:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "LAN"
    }
  });

  await screen.findByText("局域网在线");
});

it("shows 离线待同步 when a dirty mutation sync fails", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  const syncWorkspace = vi
    .fn()
    .mockResolvedValueOnce({
      tasks: [],
      syncState: {
        workspaceId: "ws-desktop",
        lastCursor: "ws-desktop:1",
        lastSyncAt: "2026-05-14T14:01:00.000Z",
        lastSyncError: null,
        lastSuccessfulChannel: "CLOUD"
      }
    })
    .mockRejectedValueOnce(new Error("offline"));

  render(
    <ControllerHarness database={database} syncWorkspace={syncWorkspace} />
  );

  await screen.findByText("已同步");

  fireEvent.click(screen.getByRole("button", { name: "Create" }));

  await screen.findByText("离线待同步");
});
```

- [ ] **Step 2: Run the controller test file and verify it fails on the old labels**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/state/useWorkbenchController.test.tsx
```

Expected: `FAIL` because the controller still treats all successful syncs as the same label and does not distinguish bootstrapping from later syncs

- [ ] **Step 3: Implement the bootstrapping flag and label derivation**

```ts
// apps/desktop/src/state/useWorkbenchController.ts
const [isBootstrapping, setIsBootstrapping] = useState(true);

async function hydrateAndSync() {
  await deps.database.initialize();

  const localTasks = await deps.database.listTasks(deps.workspaceId);
  const localSyncState = await deps.database.readSyncState(deps.workspaceId);

  if (!cancelled) {
    setTasks(localTasks);
    setSyncState(localSyncState);
  }

  try {
    await runSync();
  } finally {
    if (!cancelled) {
      setIsBootstrapping(false);
    }
  }
}

function deriveSyncLabel(input: {
  isBootstrapping: boolean;
  isSyncing: boolean;
  pendingMutations: number;
  lastSuccessfulChannel: WorkbenchState["channel"];
  lastSyncError: string | null;
}) {
  if (input.isBootstrapping && input.isSyncing) {
    return "连接中";
  }

  if (input.isSyncing) {
    return "同步中";
  }

  if (input.lastSyncError && input.pendingMutations > 0) {
    return "离线待同步";
  }

  if (input.lastSyncError) {
    return "同步失败";
  }

  if (input.lastSuccessfulChannel === "LAN") {
    return "局域网在线";
  }

  return "已同步";
}
```

- [ ] **Step 4: Run the controller tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/state/useWorkbenchController.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the controller status update**

```bash
git add apps/desktop/src/state/useWorkbenchController.ts apps/desktop/src/state/useWorkbenchController.test.tsx
git commit -m "feat: refine desktop sync status labels"
```

### Task 4: Verify The Whole Desktop Stack And Commit The Feature

**Files:**
- No new code files expected
- May touch existing files if a final test exposes a mismatch

- [ ] **Step 1: Run the Desktop-focused test set**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/syncTransport.test.ts src/lib/database.test.ts src/lib/syncEngine.test.ts src/state/useWorkbenchController.test.tsx src/app/AppShell.test.tsx
```

Expected: `PASS`

- [ ] **Step 2: Run the full workspace test suite**

Run:

```bash
corepack pnpm test
```

Expected: `PASS`

- [ ] **Step 3: Run the full workspace build**

Run:

```bash
corepack pnpm build
```

Expected: `PASS`

- [ ] **Step 4: Check the final worktree state**

Run:

```bash
git status --short
```

Expected: only the pre-existing untracked docs and `taskList_PRD.md` remain; no new uncommitted code changes should remain

- [ ] **Step 5: Commit any final fixes required by validation**

```bash
git add apps/desktop/src/app/AppShell.tsx apps/desktop/src/lib/syncTransport.ts apps/desktop/src/lib/database.ts apps/desktop/src/lib/syncEngine.ts apps/desktop/src/state/useWorkbenchController.ts
git commit -m "feat: wire desktop lan and cloud transport"
```

If validation does not require any additional code changes, leave the worktree clean and do not create an empty commit.
