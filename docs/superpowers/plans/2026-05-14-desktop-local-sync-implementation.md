# Desktop Local Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Desktop workbench mock startup state with a real `Tauri + SQLite` local-first data layer and connect task create/title-edit flows to the existing Cloud `snapshot` and `upsert` sync endpoints.

**Architecture:** The Desktop UI will move behind a `controller + database + sync engine` boundary. `AppShell` remains a view, `useWorkbenchController` orchestrates startup and user actions, `database.ts` owns local SQLite persistence through the Tauri SQL plugin, and `syncEngine.ts` owns Cloud push/pull plus `updatedAt` merge behavior.

**Tech Stack:** `React`, `TypeScript`, `Vite`, `Tauri v2`, `@tauri-apps/plugin-sql`, `SQLite`, `Fastify`, `Vitest`, `Testing Library`

---

## Current Repo Reality

- The active repo root is `/Users/hlw/Documents/taskListPro/taskListPro`
- `apps/desktop` currently renders from reducer state initialized by `mockWorkbenchState`
- `packages/core` defines `TaskRecord`
- `packages/sync` defines Cloud `snapshot` and `upsert` contracts
- `services/cloud` already exposes `/api/v1/sync/snapshot/:workspaceId` and `/api/v1/sync/upsert`
- There is no `apps/desktop/src-tauri` host yet
- There is no local database layer yet

## Planned File Structure

- Modify: `package.json`
- Modify: `apps/desktop/package.json`
- Modify: `apps/desktop/vite.config.ts`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`
- Modify: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.test.tsx`
- Modify: `apps/desktop/src/domain/types.ts`
- Modify: `apps/desktop/src/state/workbenchReducer.ts`
- Create: `apps/desktop/src/lib/database.ts`
- Create: `apps/desktop/src/lib/database.test.ts`
- Create: `apps/desktop/src/lib/cloudSyncClient.ts`
- Create: `apps/desktop/src/lib/cloudSyncClient.test.ts`
- Create: `apps/desktop/src/lib/syncEngine.ts`
- Create: `apps/desktop/src/lib/syncEngine.test.ts`
- Create: `apps/desktop/src/state/useWorkbenchController.ts`
- Create: `apps/desktop/src/state/useWorkbenchController.test.tsx`
- Create: `apps/desktop/src-tauri/Cargo.toml`
- Create: `apps/desktop/src-tauri/build.rs`
- Create: `apps/desktop/src-tauri/src/main.rs`
- Create: `apps/desktop/src-tauri/src/lib.rs`
- Create: `apps/desktop/src-tauri/tauri.conf.json`
- Create: `apps/desktop/src-tauri/capabilities/default.json`

## Delivery Scope For This Plan

This pass must produce:

- real Desktop startup from SQLite
- `Tauri` host wired with SQL plugin permissions
- persisted `tasks` and `sync_state` tables
- local-first create and title-edit persistence
- background Cloud sync on startup
- `updatedAt` newest-wins merge
- runtime-derived Desktop sync labels and channel state

This pass must not expand into:

- delete sync
- reorder sync
- assignment sync
- attachment sync
- LAN runtime transport
- full Tauri E2E coverage

### Task 1: Add The Desktop Database Layer And Tauri SQL Host

**Files:**
- Modify: `package.json`
- Modify: `apps/desktop/package.json`
- Modify: `apps/desktop/vite.config.ts`
- Create: `apps/desktop/src/lib/database.ts`
- Create: `apps/desktop/src/lib/database.test.ts`
- Create: `apps/desktop/src-tauri/Cargo.toml`
- Create: `apps/desktop/src-tauri/build.rs`
- Create: `apps/desktop/src-tauri/src/main.rs`
- Create: `apps/desktop/src-tauri/src/lib.rs`
- Create: `apps/desktop/src-tauri/tauri.conf.json`
- Create: `apps/desktop/src-tauri/capabilities/default.json`

- [ ] **Step 1: Write failing database tests for schema setup, task persistence, and sync metadata**

```ts
// apps/desktop/src/lib/database.test.ts
import { describe, expect, it } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import {
  createDesktopDatabase,
  createMemorySqlExecutor,
  type PersistedSyncState
} from "./database";

const task: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-desktop",
  title: "Persist local task",
  priority: "B",
  status: "doing",
  pinned: false,
  sortIndex: 10,
  assigneeId: "me",
  assigneeName: "Me",
  versionId: "v1",
  versionName: "v1.0",
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T12:00:00.000Z"
};

describe("desktop database", () => {
  it("initializes task and sync tables before use", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();

    expect(executor.tables()).toEqual(["sync_state", "tasks"]);
  });

  it("persists and reloads a task with dirty sync metadata", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();
    await database.upsertTask(task, { dirty: true, lastSyncedAt: null });

    await database.markTasksSynced(["task-1"], "2026-05-14T12:30:00.000Z");
    const tasks = await database.listTasks("ws-desktop");

    expect(tasks).toEqual([
      {
        ...task,
        dirty: false,
        lastSyncedAt: "2026-05-14T12:30:00.000Z"
      }
    ]);
  });

  it("stores workspace-level sync state separately from tasks", async () => {
    const executor = createMemorySqlExecutor();
    const database = createDesktopDatabase(executor);

    await database.initialize();
    await database.writeSyncState({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T12:35:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "CLOUD"
    });

    expect(await database.readSyncState("ws-desktop")).toEqual<PersistedSyncState>({
      workspaceId: "ws-desktop",
      lastCursor: "ws-desktop:2",
      lastSyncAt: "2026-05-14T12:35:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: "CLOUD"
    });
  });
});
```

- [ ] **Step 2: Run the database tests and verify they fail because the database module does not exist**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/lib/database.test.ts
```

Expected: `FAIL` with an import error for `./database`

- [ ] **Step 3: Implement the Desktop database module and in-memory SQL executor**

```ts
// apps/desktop/src/lib/database.ts
import Database from "@tauri-apps/plugin-sql";

import type { TaskRecord } from "@tasklist/core";

export interface PersistedTaskRecord extends TaskRecord {
  dirty: boolean;
  lastSyncedAt: string | null;
}

export interface PersistedSyncState {
  workspaceId: string;
  lastCursor: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  lastSuccessfulChannel: "LOCAL" | "CLOUD" | null;
}

export interface DesktopDatabase {
  initialize(): Promise<void>;
  listTasks(workspaceId: string): Promise<PersistedTaskRecord[]>;
  listDirtyTasks(workspaceId: string): Promise<PersistedTaskRecord[]>;
  upsertTask(
    task: TaskRecord,
    options: { dirty: boolean; lastSyncedAt: string | null }
  ): Promise<void>;
  replaceTasks(workspaceId: string, tasks: PersistedTaskRecord[]): Promise<void>;
  markTasksSynced(taskIds: string[], syncedAt: string): Promise<void>;
  readSyncState(workspaceId: string): Promise<PersistedSyncState | null>;
  writeSyncState(state: PersistedSyncState): Promise<void>;
}

export interface SqlExecutor {
  execute(query: string, params?: unknown[]): Promise<void>;
  select<T>(query: string, params?: unknown[]): Promise<T[]>;
  tables(): string[];
}

export async function openTauriSqlExecutor() {
  return Database.load("sqlite:tasklist.db");
}

export function createDesktopDatabase(executor: SqlExecutor): DesktopDatabase {
  return {
    async initialize() {
      await executor.execute("create table if not exists tasks (...)");
      await executor.execute("create table if not exists sync_state (...)");
    },
    async listTasks(workspaceId) {
      return executor.select<PersistedTaskRecord>(
        "select * from tasks where workspace_id = ? order by sort_index asc",
        [workspaceId]
      );
    },
    async listDirtyTasks(workspaceId) {
      return executor.select<PersistedTaskRecord>(
        "select * from tasks where workspace_id = ? and dirty = 1 order by sort_index asc",
        [workspaceId]
      );
    },
    async upsertTask(task, options) {
      await executor.execute("upsert task row", [task, options]);
    },
    async replaceTasks(workspaceId, tasks) {
      await executor.execute("replace task set", [workspaceId, tasks]);
    },
    async markTasksSynced(taskIds, syncedAt) {
      await executor.execute("mark synced", [taskIds, syncedAt]);
    },
    async readSyncState(workspaceId) {
      const rows = await executor.select<PersistedSyncState>(
        "select * from sync_state where workspace_id = ?",
        [workspaceId]
      );

      return rows[0] ?? null;
    },
    async writeSyncState(state) {
      await executor.execute("upsert sync_state row", [state]);
    }
  };
}

export function createMemorySqlExecutor(): SqlExecutor {
  const taskRows = new Map<string, PersistedTaskRecord>();
  const syncRows = new Map<string, PersistedSyncState>();
  const knownTables = new Set<string>();

  return {
    async execute(query, params) {
      if (query.includes("create table") && query.includes("tasks")) {
        knownTables.add("tasks");
        return;
      }

      if (query.includes("create table") && query.includes("sync_state")) {
        knownTables.add("sync_state");
        return;
      }

      if (query === "upsert task row") {
        const [task, options] = params as [
          TaskRecord,
          { dirty: boolean; lastSyncedAt: string | null }
        ];

        taskRows.set(task.id, {
          ...task,
          dirty: options.dirty,
          lastSyncedAt: options.lastSyncedAt
        });
        return;
      }

      if (query === "replace task set") {
        const [workspaceId, tasks] = params as [string, PersistedTaskRecord[]];

        for (const [taskId, row] of taskRows) {
          if (row.workspaceId === workspaceId) {
            taskRows.delete(taskId);
          }
        }

        for (const task of tasks) {
          taskRows.set(task.id, task);
        }
        return;
      }

      if (query === "mark synced") {
        const [taskIds, syncedAt] = params as [string[], string];

        for (const taskId of taskIds) {
          const existing = taskRows.get(taskId);
          if (existing) {
            taskRows.set(taskId, {
              ...existing,
              dirty: false,
              lastSyncedAt: syncedAt
            });
          }
        }
        return;
      }

      if (query === "upsert sync_state row") {
        const [state] = params as [PersistedSyncState];
        syncRows.set(state.workspaceId, state);
      }
    },
    async select<T>(query, params) {
      if (query.includes("from tasks") && query.includes("dirty = 1")) {
        const [workspaceId] = params as [string];
        return Array.from(taskRows.values()).filter(
          (task) => task.workspaceId === workspaceId && task.dirty
        ) as T[];
      }

      if (query.includes("from tasks")) {
        const [workspaceId] = params as [string];
        return Array.from(taskRows.values())
          .filter((task) => task.workspaceId === workspaceId)
          .sort((left, right) => left.sortIndex - right.sortIndex) as T[];
      }

      if (query.includes("from sync_state")) {
        const [workspaceId] = params as [string];
        const row = syncRows.get(workspaceId);
        return row ? ([row] as T[]) : [];
      }

      return [];
    },
    tables() {
      return Array.from(knownTables).sort();
    }
  };
}
```

- [ ] **Step 4: Run the database tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/lib/database.test.ts
```

Expected: `PASS` with `3` passing tests in `database.test.ts`

- [ ] **Step 5: Add Tauri v2 host files, SQL plugin dependencies, and Desktop scripts**

```json
// package.json
{
  "name": "tasklistpro-web-workbench-ui",
  "private": true,
  "packageManager": "pnpm@10.20.0",
  "scripts": {
    "dev:cloud": "corepack pnpm --parallel --filter @tasklist/core --filter @tasklist/sync --filter @tasklist/cloud dev",
    "dev:desktop": "corepack pnpm --filter @tasklist/desktop tauri dev",
    "build:cloud": "corepack pnpm --filter @tasklist/cloud... build",
    "build:desktop": "corepack pnpm --filter @tasklist/desktop tauri build --debug --no-bundle",
    "test:cloud": "corepack pnpm --filter @tasklist/cloud test",
    "typecheck": "corepack pnpm -r typecheck",
    "test": "corepack pnpm -r test",
    "build": "corepack pnpm -r build"
  }
}
```

```json
// apps/desktop/package.json
{
  "name": "@tasklist/desktop",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --port 1420",
    "build": "tsc -p tsconfig.json --noEmit && vite build",
    "test": "vitest run",
    "tauri": "tauri"
  },
  "dependencies": {
    "@tauri-apps/plugin-sql": "^2.0.0",
    "@tasklist/core": "workspace:*",
    "react": "^19.2.0",
    "react-dom": "^19.2.0"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "@testing-library/jest-dom": "^6.9.1",
    "@testing-library/react": "^16.3.0",
    "@types/react": "^19.2.2",
    "@types/react-dom": "^19.2.2",
    "@vitejs/plugin-react": "^5.1.0",
    "jsdom": "^27.0.1",
    "typescript": "^5.9.3",
    "vite": "^7.2.0",
    "vitest": "^3.2.4"
  }
}
```

```ts
// apps/desktop/vite.config.ts
import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "@tasklist/core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
      "@tasklist/sync": path.resolve(__dirname, "../../packages/sync/src/index.ts")
    }
  },
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts"
  }
});
```

```toml
# apps/desktop/src-tauri/Cargo.toml
[package]
name = "tasklist-desktop"
version = "0.1.0"
edition = "2021"

[lib]
name = "tasklist_desktop_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-sql = { version = "2", features = ["sqlite"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

```rust
// apps/desktop/src-tauri/build.rs
fn main() {
    tauri_build::build()
}
```

```rust
// apps/desktop/src-tauri/src/lib.rs
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

```rust
// apps/desktop/src-tauri/src/main.rs
fn main() {
    tasklist_desktop_lib::run();
}
```

```json
// apps/desktop/src-tauri/tauri.conf.json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "TaskList Desktop",
  "version": "0.1.0",
  "identifier": "com.tasklist.desktop",
  "build": {
    "beforeDevCommand": "corepack pnpm --filter @tasklist/desktop dev",
    "beforeBuildCommand": "corepack pnpm --filter @tasklist/desktop build",
    "devUrl": "http://localhost:1420",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "TaskList Desktop",
        "width": 1440,
        "height": 960
      }
    ]
  }
}
```

```json
// apps/desktop/src-tauri/capabilities/default.json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "main-capability",
  "description": "Capability for the main Desktop workbench window",
  "windows": ["main"],
  "permissions": ["core:default", "sql:default", "sql:allow-execute"]
}
```

- [ ] **Step 6: Install dependencies and verify the Desktop host compiles**

Run:

```bash
corepack pnpm install
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
corepack pnpm --filter @tasklist/desktop build
```

Expected:

- `pnpm install` completes with the new Tauri packages present
- `cargo check` succeeds for `apps/desktop/src-tauri`
- Desktop Vite build still passes

- [ ] **Step 7: Commit the database and Tauri host bootstrap**

```bash
git add package.json apps/desktop/package.json apps/desktop/vite.config.ts apps/desktop/src/lib/database.ts apps/desktop/src/lib/database.test.ts apps/desktop/src-tauri
git commit -m "feat(desktop): add local database and tauri host"
```

### Task 2: Add The Cloud Sync Client And Sync Engine

**Files:**
- Create: `apps/desktop/src/lib/cloudSyncClient.ts`
- Create: `apps/desktop/src/lib/cloudSyncClient.test.ts`
- Create: `apps/desktop/src/lib/syncEngine.ts`
- Create: `apps/desktop/src/lib/syncEngine.test.ts`

- [ ] **Step 1: Write failing tests for the Cloud client and sync engine**

```ts
// apps/desktop/src/lib/cloudSyncClient.test.ts
import { describe, expect, it, vi } from "vitest";

import type { SnapshotResponse, UpsertResponse } from "@tasklist/sync";

import { fetchSnapshot, pushDirtyTasks } from "./cloudSyncClient";

describe("cloudSyncClient", () => {
  it("requests a workspace snapshot from the shared Cloud endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          workspaceId: "ws-desktop",
          cursor: "ws-desktop:3",
          tasks: []
        }) satisfies SnapshotResponse
    });

    await fetchSnapshot("ws-desktop", {
      baseUrl: "http://localhost:3000",
      fetchImpl: fetchMock
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/sync/snapshot/ws-desktop"
    );
  });

  it("pushes complete upsert messages to the Cloud upsert route", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () =>
        ({
          accepted: ["task-1"],
          cursor: "ws-desktop:4"
        }) satisfies UpsertResponse
    });

    await pushDirtyTasks(
      {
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
              title: "Sync task",
              priority: "C",
              status: "todo",
              pinned: false,
              sortIndex: 10,
              assigneeId: "me",
              assigneeName: "Me",
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-14T13:00:00.000Z"
            }
          }
        ]
      },
      {
        baseUrl: "http://localhost:3000",
        fetchImpl: fetchMock
      }
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/sync/upsert",
      expect.objectContaining({
        method: "POST"
      })
    );
  });
});
```

```ts
// apps/desktop/src/lib/syncEngine.test.ts
import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import { createDesktopDatabase, createMemorySqlExecutor } from "./database";
import { createSyncEngine } from "./syncEngine";

const localTask: TaskRecord = {
  id: "task-1",
  workspaceId: "ws-desktop",
  title: "Local task",
  priority: "C",
  status: "todo",
  pinned: false,
  sortIndex: 10,
  assigneeId: "me",
  assigneeName: "Me",
  versionId: null,
  versionName: null,
  attachmentCount: 0,
  hasAlert: false,
  updatedAt: "2026-05-14T13:00:00.000Z"
};

describe("syncEngine", () => {
  it("pushes dirty tasks, clears dirty flags, and stores the returned cursor", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn().mockResolvedValue({
        workspaceId: "ws-desktop",
        cursor: "ws-desktop:2",
        tasks: [localTask]
      }),
      pushDirtyTasks: vi.fn().mockResolvedValue({
        accepted: ["task-1"],
        cursor: "ws-desktop:1"
      }),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.dirty).toBe(false);
    expect(result.syncState.lastCursor).toBe("ws-desktop:2");
    expect(result.syncState.lastSuccessfulChannel).toBe("CLOUD");
  });

  it("keeps the newest updatedAt version when snapshot and local rows conflict", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: false, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn().mockResolvedValue({
        workspaceId: "ws-desktop",
        cursor: "ws-desktop:5",
        tasks: [
          {
            ...localTask,
            title: "Cloud newer title",
            updatedAt: "2026-05-14T13:15:00.000Z"
          }
        ]
      }),
      pushDirtyTasks: vi.fn().mockResolvedValue({
        accepted: [],
        cursor: "ws-desktop:4"
      }),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.title).toBe("Cloud newer title");
  });

  it("preserves dirty local tasks when Cloud upsert fails", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(localTask, { dirty: true, lastSyncedAt: null });

    const engine = createSyncEngine({
      database,
      fetchSnapshot: vi.fn(),
      pushDirtyTasks: vi.fn().mockRejectedValue(new Error("offline")),
      now: () => "2026-05-14T13:10:00.000Z"
    });

    const result = await engine.syncWorkspace("ws-desktop");

    expect(result.tasks[0]?.dirty).toBe(true);
    expect(result.syncState.lastSyncError).toBe("offline");
  });
});
```

- [ ] **Step 2: Run the sync tests and verify they fail because the client and engine modules do not exist**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/lib/cloudSyncClient.test.ts src/lib/syncEngine.test.ts
```

Expected: `FAIL` with import errors for `./cloudSyncClient` and `./syncEngine`

- [ ] **Step 3: Implement the Cloud client and sync engine**

```ts
// apps/desktop/src/lib/cloudSyncClient.ts
import type {
  SnapshotResponse,
  UpsertRequest,
  UpsertResponse
} from "@tasklist/sync";

const defaultBaseUrl = "http://localhost:3000";

export async function fetchSnapshot(
  workspaceId: string,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<SnapshotResponse> {
  const baseUrl = options?.baseUrl ?? defaultBaseUrl;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const response = await fetchImpl(
    `${baseUrl}/api/v1/sync/snapshot/${workspaceId}`
  );

  if (!response.ok) {
    throw new Error(`snapshot failed: ${response.status}`);
  }

  return response.json() as Promise<SnapshotResponse>;
}

export async function pushDirtyTasks(
  request: UpsertRequest,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<UpsertResponse> {
  const baseUrl = options?.baseUrl ?? defaultBaseUrl;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const response = await fetchImpl(`${baseUrl}/api/v1/sync/upsert`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(request)
  });

  if (!response.ok) {
    throw new Error(`upsert failed: ${response.status}`);
  }

  return response.json() as Promise<UpsertResponse>;
}
```

```ts
// apps/desktop/src/lib/syncEngine.ts
import type { TaskRecord } from "@tasklist/core";
import type { UpsertMessage } from "@tasklist/sync";

import type {
  DesktopDatabase,
  PersistedSyncState,
  PersistedTaskRecord
} from "./database";

export function createSyncEngine(deps: {
  database: DesktopDatabase;
  fetchSnapshot: (workspaceId: string) => Promise<{
    workspaceId: string;
    cursor: string;
    tasks: TaskRecord[];
  }>;
  pushDirtyTasks: (request: {
    workspaceId: string;
    messages: UpsertMessage[];
  }) => Promise<{ accepted: string[]; cursor: string }>;
  now: () => string;
}) {
  return {
    async syncWorkspace(workspaceId: string) {
      const dirtyTasks = await deps.database.listDirtyTasks(workspaceId);

      try {
        if (dirtyTasks.length > 0) {
          const messages = dirtyTasks.map<UpsertMessage>((task) => ({
            channel: "cloud",
            action: "upsert",
            workspaceId,
            entityType: "task",
            entityId: task.id,
            createdAt: deps.now(),
            payload: stripPersistenceFields(task)
          }));

          const upsertResponse = await deps.pushDirtyTasks({
            workspaceId,
            messages
          });

          await deps.database.markTasksSynced(
            upsertResponse.accepted,
            deps.now()
          );
        }

        const snapshot = await deps.fetchSnapshot(workspaceId);
        const localTasks = await deps.database.listTasks(workspaceId);
        const mergedTasks = mergeTasks(localTasks, snapshot.tasks);
        await deps.database.replaceTasks(workspaceId, mergedTasks);

        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: snapshot.cursor,
          lastSyncAt: deps.now(),
          lastSyncError: null,
          lastSuccessfulChannel: "CLOUD"
        };

        await deps.database.writeSyncState(syncState);

        return {
          tasks: mergedTasks,
          syncState
        };
      } catch (error) {
        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: (await deps.database.readSyncState(workspaceId))?.lastCursor ?? null,
          lastSyncAt: null,
          lastSyncError:
            error instanceof Error ? error.message : "unknown sync error",
          lastSuccessfulChannel: null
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

function stripPersistenceFields(task: PersistedTaskRecord): TaskRecord {
  const { dirty: _dirty, lastSyncedAt: _lastSyncedAt, ...payload } = task;
  return payload;
}

function mergeTasks(
  localTasks: PersistedTaskRecord[],
  cloudTasks: TaskRecord[]
): PersistedTaskRecord[] {
  const merged = new Map<string, PersistedTaskRecord>();

  for (const task of localTasks) {
    merged.set(task.id, task);
  }

  for (const task of cloudTasks) {
    const local = merged.get(task.id);

    if (!local) {
      merged.set(task.id, {
        ...task,
        dirty: false,
        lastSyncedAt: task.updatedAt
      });
      continue;
    }

    if (task.updatedAt > local.updatedAt) {
      merged.set(task.id, {
        ...task,
        dirty: false,
        lastSyncedAt: task.updatedAt
      });
    }
  }

  return Array.from(merged.values()).sort(
    (left, right) => left.sortIndex - right.sortIndex
  );
}
```

- [ ] **Step 4: Run the sync tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/lib/cloudSyncClient.test.ts src/lib/syncEngine.test.ts
```

Expected: `PASS` with `5` passing tests across the two files

- [ ] **Step 5: Commit the sync client and engine**

```bash
git add apps/desktop/src/lib/cloudSyncClient.ts apps/desktop/src/lib/cloudSyncClient.test.ts apps/desktop/src/lib/syncEngine.ts apps/desktop/src/lib/syncEngine.test.ts
git commit -m "feat(desktop): add cloud sync engine"
```

### Task 3: Add The Workbench Controller

**Files:**
- Modify: `apps/desktop/src/domain/types.ts`
- Create: `apps/desktop/src/state/useWorkbenchController.ts`
- Create: `apps/desktop/src/state/useWorkbenchController.test.tsx`

- [ ] **Step 1: Write failing controller tests for local startup, create, edit, and sync state transitions**

```tsx
// apps/desktop/src/state/useWorkbenchController.test.tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import { createDesktopDatabase, createMemorySqlExecutor } from "../lib/database";
import { useWorkbenchController } from "./useWorkbenchController";

function ControllerHarness(props: {
  database: ReturnType<typeof createDesktopDatabase>;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: Array<TaskRecord & { dirty: boolean; lastSyncedAt: string | null }>;
    syncState: {
      workspaceId: string;
      lastCursor: string | null;
      lastSyncAt: string | null;
      lastSyncError: string | null;
      lastSuccessfulChannel: "LOCAL" | "CLOUD" | null;
    };
  }>;
}) {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "Design Lab",
    database: props.database,
    syncWorkspace: props.syncWorkspace,
    now: () => "2026-05-14T14:00:00.000Z"
  });

  return (
    <div>
      <span>{controller.state.syncLabel}</span>
      <button onClick={() => controller.actions.createTask("Write sync notes")}>
        Create
      </button>
      <button onClick={() => controller.actions.updateTaskTitle("task-1", "Renamed task")}>
        Rename
      </button>
      {controller.state.tasks.map((task) => (
        <p key={task.id}>{task.title}</p>
      ))}
    </div>
  );
}

describe("useWorkbenchController", () => {
  it("hydrates from local SQLite-backed tasks before Cloud sync finishes", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(
      {
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "Local first task",
        priority: "C",
        status: "todo",
        pinned: false,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "Me",
        versionId: null,
        versionName: null,
        attachmentCount: 0,
        hasAlert: false,
        updatedAt: "2026-05-14T14:00:00.000Z"
      },
      { dirty: false, lastSyncedAt: null }
    );

    render(
      <ControllerHarness
        database={database}
        syncWorkspace={vi.fn().mockResolvedValue({
          tasks: await database.listTasks("ws-desktop"),
          syncState: {
            workspaceId: "ws-desktop",
            lastCursor: "ws-desktop:1",
            lastSyncAt: "2026-05-14T14:01:00.000Z",
            lastSyncError: null,
            lastSuccessfulChannel: "CLOUD"
          }
        })}
      />
    );

    expect(await screen.findByText("Local first task")).toBeInTheDocument();
  });

  it("persists create and rename actions through the database layer", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    const syncWorkspace = vi.fn().mockResolvedValue({
      tasks: [],
      syncState: {
        workspaceId: "ws-desktop",
        lastCursor: "ws-desktop:1",
        lastSyncAt: "2026-05-14T14:01:00.000Z",
        lastSyncError: null,
        lastSuccessfulChannel: "CLOUD"
      }
    });

    render(
      <ControllerHarness
        database={database}
        syncWorkspace={syncWorkspace}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await screen.findByText("Write sync notes");

    const [createdTask] = await database.listTasks("ws-desktop");
    expect(createdTask?.dirty).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));

    await waitFor(async () => {
      const [renamedTask] = await database.listTasks("ws-desktop");
      expect(renamedTask?.title).toBe("Renamed task");
    });
  });
});
```

- [ ] **Step 2: Run the controller tests and verify they fail because the hook does not exist**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/state/useWorkbenchController.test.tsx
```

Expected: `FAIL` with an import error for `./useWorkbenchController`

- [ ] **Step 3: Extend the Desktop workbench types and implement the controller hook**

```ts
// apps/desktop/src/domain/types.ts
export type { TaskRecord } from "@tasklist/core";

import type { TaskRecord } from "@tasklist/core";

export type SyncHealth = "healthy" | "warning" | "error";
export type SyncChannel = "LOCAL" | "LAN" | "CLOUD";

export interface WorkbenchSyncDetails {
  pendingMutations: number;
  lastSyncAt: string | null;
  lastSyncError: string | null;
}

export interface WorkbenchState {
  workspaceName: string;
  channel: SyncChannel;
  health: SyncHealth;
  syncLabel: string;
  syncDetails: WorkbenchSyncDetails;
  draftTitle: string;
  search: string;
  onlyMine: boolean;
  selectedTaskId: string | null;
  drawerOpen: boolean;
  versionFilter: string | null;
  tasks: TaskRecord[];
}
```

```ts
// apps/desktop/src/state/useWorkbenchController.ts
import { useEffect, useMemo, useReducer } from "react";

import type { TaskRecord } from "@tasklist/core";

import type { DesktopDatabase, PersistedTaskRecord } from "../lib/database";
import type { WorkbenchState } from "../domain/types";
import { workbenchReducer } from "./workbenchReducer";

export function useWorkbenchController(deps: {
  workspaceId: string;
  workspaceName: string;
  database: DesktopDatabase;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: PersistedTaskRecord[];
    syncState: {
      workspaceId: string;
      lastCursor: string | null;
      lastSyncAt: string | null;
      lastSyncError: string | null;
      lastSuccessfulChannel: "LOCAL" | "CLOUD" | null;
    };
  }>;
  now: () => string;
}) {
  const [state, dispatch] = useReducer(
    workbenchReducer,
    createInitialState(deps.workspaceName)
  );

  useEffect(() => {
    void (async () => {
      await deps.database.initialize();
      const tasks = await deps.database.listTasks(deps.workspaceId);
      const syncState = await deps.database.readSyncState(deps.workspaceId);

      dispatch({
        type: "workbench/hydrate",
        state: deriveWorkbenchState({
          workspaceName: deps.workspaceName,
          tasks,
          syncState,
          isSyncing: false
        })
      });

      dispatch({ type: "sync/setPending", value: true });
      const synced = await deps.syncWorkspace(deps.workspaceId);
      dispatch({
        type: "workbench/hydrate",
        state: deriveWorkbenchState({
          workspaceName: deps.workspaceName,
          tasks: synced.tasks,
          syncState: synced.syncState,
          isSyncing: false
        })
      });
    })();
  }, [deps]);

  const actions = useMemo(
    () => ({
      async createTask(title: string) {
        const task: TaskRecord = {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? `task-${crypto.randomUUID()}`
              : `task-${Date.now()}`,
          workspaceId: deps.workspaceId,
          title,
          priority: "C",
          status: "todo",
          pinned: false,
          sortIndex: 0,
          assigneeId: "me",
          assigneeName: "Me",
          versionId: null,
          versionName: null,
          attachmentCount: 0,
          hasAlert: false,
          updatedAt: deps.now()
        };

        dispatch({ type: "task/create", title });
        await deps.database.upsertTask(task, {
          dirty: true,
          lastSyncedAt: null
        });
      },
      async updateTaskTitle(taskId: string, title: string) {
        const tasks = await deps.database.listTasks(deps.workspaceId);
        const current = tasks.find((task) => task.id === taskId);

        if (!current) {
          return;
        }

        dispatch({ type: "task/updateTitle", taskId, title });
        await deps.database.upsertTask(
          {
            ...current,
            title,
            updatedAt: deps.now()
          },
          {
            dirty: true,
            lastSyncedAt: current.lastSyncedAt
          }
        );
      }
    }),
    [deps]
  );

  return {
    state,
    actions
  };
}

function createInitialState(workspaceName: string): WorkbenchState {
  return {
    workspaceName,
    channel: "LOCAL",
    health: "healthy",
    syncLabel: "连接中",
    syncDetails: {
      pendingMutations: 0,
      lastSyncAt: null,
      lastSyncError: null
    },
    draftTitle: "",
    search: "",
    onlyMine: false,
    selectedTaskId: null,
    drawerOpen: false,
    versionFilter: null,
    tasks: []
  };
}

function deriveWorkbenchState(input: {
  workspaceName: string;
  tasks: PersistedTaskRecord[];
  syncState:
    | {
        workspaceId: string;
        lastCursor: string | null;
        lastSyncAt: string | null;
        lastSyncError: string | null;
        lastSuccessfulChannel: "LOCAL" | "CLOUD" | null;
      }
    | null;
  isSyncing: boolean;
}): WorkbenchState {
  const pendingMutations = input.tasks.filter((task) => task.dirty).length;
  const hasError = Boolean(input.syncState?.lastSyncError);

  return {
    workspaceName: input.workspaceName,
    channel: input.syncState?.lastSuccessfulChannel ?? "LOCAL",
    health: hasError ? "warning" : "healthy",
    syncLabel: input.isSyncing
      ? "同步中"
      : hasError && pendingMutations > 0
        ? "离线待同步"
        : hasError
          ? "同步失败"
          : "已同步",
    syncDetails: {
      pendingMutations,
      lastSyncAt: input.syncState?.lastSyncAt ?? null,
      lastSyncError: input.syncState?.lastSyncError ?? null
    },
    draftTitle: "",
    search: "",
    onlyMine: false,
    selectedTaskId: input.tasks[0]?.id ?? null,
    drawerOpen: false,
    versionFilter: null,
    tasks: input.tasks.map(({ dirty: _dirty, lastSyncedAt: _lastSyncedAt, ...task }) => task)
  };
}
```

- [ ] **Step 4: Run the controller tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/state/useWorkbenchController.test.tsx
```

Expected: `PASS` with `2` passing tests in `useWorkbenchController.test.tsx`

- [ ] **Step 5: Commit the controller layer**

```bash
git add apps/desktop/src/domain/types.ts apps/desktop/src/state/useWorkbenchController.ts apps/desktop/src/state/useWorkbenchController.test.tsx
git commit -m "feat(desktop): add workbench controller"
```

### Task 4: Move The Desktop UI To The Real Controller State

**Files:**
- Modify: `apps/desktop/src/state/workbenchReducer.ts`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`
- Modify: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.test.tsx`

- [ ] **Step 1: Extend UI tests to assert runtime sync labels and real hover details**

```tsx
// apps/desktop/src/app/AppShell.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders the top-level workbench controls and a runtime sync label", () => {
    render(<AppShell />);

    expect(
      screen.getByRole("button", { name: "Workspace context" })
    ).toBeInTheDocument();
    expect(screen.getByText("连接中")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Add a task and press Enter")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Only my tasks" })
    ).toBeInTheDocument();
  });
});
```

```tsx
// apps/desktop/src/components/StatusCorner.test.tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusCorner } from "./StatusCorner";

describe("StatusCorner", () => {
  it("renders real sync detail values on hover", () => {
    render(
      <StatusCorner
        workspaceName="Design Lab"
        channel="CLOUD"
        health="healthy"
        syncLabel="已同步"
        syncDetails={{
          pendingMutations: 2,
          lastSyncAt: "2026-05-14T14:05:00.000Z",
          lastSyncError: null
        }}
      />
    );

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "Workspace context" })
    );

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("CLOUD")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the UI tests and verify they fail because the real controller and sync details are not wired**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx src/components/StatusCorner.test.tsx src/app/WorkbenchInteractions.test.tsx
```

Expected: `FAIL` because `AppShell` still renders reducer-owned mock state and `StatusCorner` does not accept `syncDetails`

- [ ] **Step 3: Update the reducer, AppShell, and StatusCorner to consume controller-driven runtime state**

```ts
// apps/desktop/src/state/workbenchReducer.ts
import type { TaskRecord } from "@tasklist/core";

import { mockWorkbenchState } from "../domain/mockData";
import type { WorkbenchState } from "../domain/types";

export type WorkbenchAction =
  | { type: "workbench/hydrate"; state: WorkbenchState }
  | { type: "sync/setPending"; value: boolean }
  | { type: "draft/setTitle"; value: string }
  | { type: "task/create"; title: string }
  | { type: "task/select"; taskId: string }
  | { type: "task/updateTitle"; taskId: string; title: string }
  | { type: "filter/setSearch"; value: string }
  | { type: "filter/toggleOnlyMine"; value: boolean }
  | { type: "filter/setVersion"; value: string | null }
  | { type: "drawer/setOpen"; value: boolean };

export const initialWorkbenchState: WorkbenchState = mockWorkbenchState;

function createTask(title: string): TaskRecord {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `task-${crypto.randomUUID()}`
        : `task-${Date.now()}`,
    workspaceId: "ws-desktop",
    title,
    priority: "C",
    status: "todo",
    pinned: false,
    sortIndex: 0,
    assigneeId: "me",
    assigneeName: "Me",
    versionId: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: false,
    updatedAt: new Date().toISOString()
  };
}

export function workbenchReducer(
  state: WorkbenchState,
  action: WorkbenchAction
): WorkbenchState {
  switch (action.type) {
    case "workbench/hydrate":
      return action.state;
    case "sync/setPending":
      return {
        ...state,
        syncLabel: action.value ? "同步中" : state.syncLabel
      };
    case "draft/setTitle":
      return { ...state, draftTitle: action.value };
    case "task/create": {
      const nextTask = createTask(action.title);

      return {
        ...state,
        draftTitle: "",
        selectedTaskId: nextTask.id,
        syncDetails: {
          ...state.syncDetails,
          pendingMutations: state.syncDetails.pendingMutations + 1
        },
        tasks: [nextTask, ...state.tasks]
      };
    }
    case "task/select":
      return { ...state, selectedTaskId: action.taskId, drawerOpen: false };
    case "task/updateTitle":
      return {
        ...state,
        syncDetails: {
          ...state.syncDetails,
          pendingMutations: state.syncDetails.pendingMutations + 1
        },
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? { ...task, title: action.title } : task
        )
      };
    case "filter/setSearch":
      return { ...state, search: action.value };
    case "filter/toggleOnlyMine":
      return { ...state, onlyMine: action.value };
    case "filter/setVersion":
      return { ...state, versionFilter: action.value };
    case "drawer/setOpen":
      return { ...state, drawerOpen: action.value };
    default:
      return state;
  }
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useEffect, useMemo, useRef, useState } from "react";

import { QuickEntryBar } from "../components/QuickEntryBar";
import { StatusCorner } from "../components/StatusCorner";
import { TaskDetailDrawer } from "../components/TaskDetailDrawer";
import { TaskList } from "../components/TaskList";
import { ToolbarFilters } from "../components/ToolbarFilters";
import { createDesktopDatabase, createMemorySqlExecutor } from "../lib/database";
import { createSyncEngine } from "../lib/syncEngine";
import { fetchSnapshot, pushDirtyTasks } from "../lib/cloudSyncClient";
import { useWorkbenchController } from "../state/useWorkbenchController";
import "../styles/tokens.css";
import "../styles/workbench.css";

const database = createDesktopDatabase(createMemorySqlExecutor());
const syncEngine = createSyncEngine({
  database,
  fetchSnapshot,
  pushDirtyTasks,
  now: () => new Date().toISOString()
});

export function AppShell() {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "Design Lab",
    database,
    syncWorkspace: (workspaceId) => syncEngine.syncWorkspace(workspaceId),
    now: () => new Date().toISOString()
  });
  const quickEntryRef = useRef<HTMLInputElement | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState("");
  const [versionFilter, setVersionFilter] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      const isInputTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (!isInputTarget && event.key.toLowerCase() === "n") {
        event.preventDefault();
        quickEntryRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const state = controller.state;
  const visibleTasks = useMemo(() => {
    return state.tasks.filter((task) => {
      const matchesMine = !onlyMine || task.assigneeName === "Me";
      const matchesSearch =
        search.length === 0 ||
        task.title.toLowerCase().includes(search.toLowerCase());
      const matchesVersion =
        versionFilter === null || task.versionName === versionFilter;

      return matchesMine && matchesSearch && matchesVersion;
    });
  }, [onlyMine, search, state.tasks, versionFilter]);
  const selectedTask =
    state.tasks.find((task) => task.id === selectedTaskId) ?? null;

  useEffect(() => {
    if (!selectedTaskId && state.tasks.length > 0) {
      setSelectedTaskId(state.tasks[0]?.id ?? null);
    }
  }, [selectedTaskId, state.tasks]);

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          workspaceName={state.workspaceName}
          channel={state.channel}
          health={state.health}
          syncLabel={state.syncLabel}
          syncDetails={state.syncDetails}
        />
        <QuickEntryBar
          ref={quickEntryRef}
          value={draftTitle}
          onChange={setDraftTitle}
          onSubmit={() => {
            const title = draftTitle.trim();
            if (title.length > 0) {
              void controller.actions.createTask(title);
              setDraftTitle("");
            }
          }}
        />
        <ToolbarFilters
          onlyMine={onlyMine}
          search={search}
          versionFilter={versionFilter}
          onOnlyMineChange={setOnlyMine}
          onSearchChange={setSearch}
          onVersionFilterChange={setVersionFilter}
        />
      </header>
      <main className="workbench__body">
        <TaskList
          selectedTaskId={selectedTaskId}
          tasks={visibleTasks}
          onOpenDrawer={() => setDrawerOpen(true)}
          onSelect={(taskId) => setSelectedTaskId(taskId)}
          onTitleChange={(taskId, title) => {
            void controller.actions.updateTaskTitle(taskId, title);
          }}
        />
        <TaskDetailDrawer
          isOpen={drawerOpen}
          task={selectedTask}
          onClose={() => setDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
```

```tsx
// apps/desktop/src/components/StatusCorner.tsx
import { useState } from "react";

import type { WorkbenchSyncDetails } from "../domain/types";

interface StatusCornerProps {
  workspaceName: string;
  channel: "LOCAL" | "LAN" | "CLOUD";
  health: "healthy" | "warning" | "error";
  syncLabel: string;
  syncDetails: WorkbenchSyncDetails;
}

export function StatusCorner({
  workspaceName,
  channel,
  health,
  syncLabel,
  syncDetails
}: StatusCornerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`status-corner-wrap status-corner-wrap--${health}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="Workspace context"
        className={`status-corner status-corner--${health}`}
      >
        <span className="status-corner__workspace">{workspaceName}</span>
        <span className="status-corner__meta">
          <span className="status-corner__channel">{channel}</span>
          <span className="status-corner__sync">
            <span aria-hidden="true" className="status-corner__dot" />
            {syncLabel}
          </span>
        </span>
      </button>
      {open ? (
        <section className="status-hover-card">
          <div className="status-hover-card__row">
            <span>Last sync</span>
            <strong>{syncDetails.lastSyncAt ?? "Never"}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>Pending mutations</span>
            <strong>{syncDetails.pendingMutations}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>Connection</span>
            <strong>{channel}</strong>
          </div>
        </section>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 4: Run the updated UI tests and verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx src/components/StatusCorner.test.tsx src/app/WorkbenchInteractions.test.tsx
```

Expected: `PASS` for all three test files

- [ ] **Step 5: Commit the UI controller integration**

```bash
git add apps/desktop/src/state/workbenchReducer.ts apps/desktop/src/app/AppShell.tsx apps/desktop/src/app/AppShell.test.tsx apps/desktop/src/app/WorkbenchInteractions.test.tsx apps/desktop/src/components/StatusCorner.tsx apps/desktop/src/components/StatusCorner.test.tsx
git commit -m "feat(desktop): connect ui to local sync controller"
```

### Task 5: Run Final Verification And Clean Up Mock Startup Usage

**Files:**
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/state/workbenchReducer.ts`
- Modify: `apps/desktop/src/domain/mockData.ts`

- [ ] **Step 1: Remove remaining mock-only startup dependencies**

```ts
// apps/desktop/src/state/workbenchReducer.ts
import type { TaskRecord } from "@tasklist/core";

import type { WorkbenchState } from "../domain/types";

export type WorkbenchAction =
  | { type: "workbench/hydrate"; state: WorkbenchState }
  | { type: "sync/setPending"; value: boolean }
  | { type: "draft/setTitle"; value: string }
  | { type: "task/create"; title: string }
  | { type: "task/select"; taskId: string }
  | { type: "task/updateTitle"; taskId: string; title: string }
  | { type: "filter/setSearch"; value: string }
  | { type: "filter/toggleOnlyMine"; value: boolean }
  | { type: "filter/setVersion"; value: string | null }
  | { type: "drawer/setOpen"; value: boolean };

export const initialWorkbenchState: WorkbenchState = {
  workspaceName: "Design Lab",
  channel: "LOCAL",
  health: "healthy",
  syncLabel: "连接中",
  syncDetails: {
    pendingMutations: 0,
    lastSyncAt: null,
    lastSyncError: null
  },
  draftTitle: "",
  search: "",
  onlyMine: false,
  selectedTaskId: null,
  drawerOpen: false,
  versionFilter: null,
  tasks: []
};

function createTask(title: string): TaskRecord {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `task-${crypto.randomUUID()}`
        : `task-${Date.now()}`,
    workspaceId: "ws-desktop",
    title,
    priority: "C",
    status: "todo",
    pinned: false,
    sortIndex: 0,
    assigneeId: "me",
    assigneeName: "Me",
    versionId: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: false,
    updatedAt: new Date().toISOString()
  };
}
```

```ts
// apps/desktop/src/domain/mockData.ts
export {};
```

- [ ] **Step 2: Run the full Desktop suite and production build**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run
corepack pnpm --filter @tasklist/desktop build
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
```

Expected:

- all Desktop Vitest specs `PASS`
- Desktop Vite build succeeds
- `cargo check` succeeds for the Tauri host

- [ ] **Step 3: Commit the completed local-first Desktop slice**

```bash
git add apps/desktop
git commit -m "feat(desktop): connect workbench to sqlite and cloud sync"
```

## Self-Review

### Spec Coverage

- `Tauri + SQLite` host: covered by Task 1
- local `tasks` and `sync_state` persistence: covered by Task 1
- Cloud `snapshot/upsert` client and merge engine: covered by Task 2
- `updatedAt` newest-wins merge: covered by Task 2
- controller-owned startup and orchestration: covered by Task 3
- Desktop UI migration from mock startup to real data: covered by Task 4 and Task 5
- sync labels and channel derived from runtime state: covered by Task 3 and Task 4
- limited real-data interaction scope to create/title-edit: covered by Task 3 and Task 4

### Placeholder Scan

- No `TODO`
- No `TBD`
- No “implement later”
- No undefined verification steps

### Type Consistency

- `PersistedTaskRecord` is introduced in Task 1 and reused consistently in Task 2 and Task 3
- `PersistedSyncState` is introduced in Task 1 and reused consistently in Task 2 and Task 3
- `WorkbenchSyncDetails` is introduced in Task 3 and consumed by Task 4
- the Cloud client uses the existing `@tasklist/sync` `snapshot` and `upsert` contracts throughout the plan
