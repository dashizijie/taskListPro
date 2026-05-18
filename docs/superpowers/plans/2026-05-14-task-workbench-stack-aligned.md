# Task Workbench Stack-Aligned Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first runnable TaskList desktop slice on the confirmed stack: `React + TypeScript + Vite` frontend, `Tauri` desktop shell, `Node.js` cloud service, `SQLite` local database layer, and a shared `LAN / Cloud` sync protocol surface.

**Architecture:** The repo currently contains docs only, so implementation should start by bootstrapping a real monorepo with `apps/desktop`, `services/cloud`, and shared packages. The desktop app should be `local-first`: React UI talks to SQLite through Tauri SQL guest bindings, shared domain types live in `packages/core`, sync payload contracts live in `packages/sync`, and the cloud service exposes typed sync endpoints using the same contracts.

**Tech Stack:** `pnpm` workspace, React, TypeScript, Vite, Tauri v2, Fastify, SQLite via `@tauri-apps/plugin-sql` and `tauri-plugin-sql`, Vitest, Testing Library

---

## Sources Checked Before Writing This Plan

- Tauri v2 project creation and manual CLI setup
- Tauri v2 Vite integration
- Tauri SQL plugin initialization and `Database.load('sqlite:...')` usage
- Fastify TypeScript server and `inject()` testing pattern

## Scope For This Plan

This plan builds a vertical slice that includes:

- Desktop workbench shell in Tauri
- Shared task/workspace/sync types
- Local SQLite-backed task storage
- Cloud service health and sync endpoints
- Desktop cloud sync adapter
- UI states for `LOCAL / CLOUD`, sync health, quick entry, filters, dense task stream, and detail drawer

This plan does not implement:

- Full LAN transport runtime
- Workspace/member admin screens
- Real file upload backend
- Conflict resolution beyond last-write-wins upsert

## Planned File Structure

- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `apps/desktop/package.json`
- Create: `apps/desktop/index.html`
- Create: `apps/desktop/tsconfig.json`
- Create: `apps/desktop/vite.config.ts`
- Create: `apps/desktop/src/main.tsx`
- Create: `apps/desktop/src/App.tsx`
- Create: `apps/desktop/src/app/AppShell.tsx`
- Create: `apps/desktop/src/app/AppShell.test.tsx`
- Create: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Create: `apps/desktop/src/components/StatusCorner.tsx`
- Create: `apps/desktop/src/components/QuickEntryBar.tsx`
- Create: `apps/desktop/src/components/ToolbarFilters.tsx`
- Create: `apps/desktop/src/components/VersionFilterPopover.tsx`
- Create: `apps/desktop/src/components/TaskList.tsx`
- Create: `apps/desktop/src/components/TaskRow.tsx`
- Create: `apps/desktop/src/components/TaskActionStrip.tsx`
- Create: `apps/desktop/src/components/TaskDetailDrawer.tsx`
- Create: `apps/desktop/src/components/EmptyState.tsx`
- Create: `apps/desktop/src/lib/database.ts`
- Create: `apps/desktop/src/lib/cloudSyncClient.ts`
- Create: `apps/desktop/src/lib/syncEngine.ts`
- Create: `apps/desktop/src/state/useWorkbenchController.ts`
- Create: `apps/desktop/src/test/setup.ts`
- Create: `apps/desktop/src/styles/tokens.css`
- Create: `apps/desktop/src/styles/global.css`
- Create: `apps/desktop/src/styles/workbench.css`
- Create: `apps/desktop/src-tauri/Cargo.toml`
- Create: `apps/desktop/src-tauri/build.rs`
- Create: `apps/desktop/src-tauri/src/main.rs`
- Create: `apps/desktop/src-tauri/src/lib.rs`
- Create: `apps/desktop/src-tauri/tauri.conf.json`
- Create: `services/cloud/package.json`
- Create: `services/cloud/tsconfig.json`
- Create: `services/cloud/src/app.ts`
- Create: `services/cloud/src/server.ts`
- Create: `services/cloud/src/routes/health.ts`
- Create: `services/cloud/src/routes/sync.ts`
- Create: `services/cloud/src/storage/memoryWorkspaceStore.ts`
- Create: `services/cloud/src/app.test.ts`
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/core/src/task.ts`
- Create: `packages/core/src/workbench.ts`
- Create: `packages/core/src/workbench.test.ts`
- Create: `packages/sync/package.json`
- Create: `packages/sync/tsconfig.json`
- Create: `packages/sync/src/index.ts`
- Create: `packages/sync/src/messages.ts`
- Create: `packages/sync/src/http.ts`
- Create: `packages/sync/src/transports.ts`
- Create: `packages/sync/src/http.test.ts`
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/src/sql.ts`
- Create: `packages/db/src/migrations.ts`
- Create: `packages/db/src/taskRepository.ts`
- Create: `packages/db/src/taskRepository.test.ts`

### Task 1: Bootstrap The Monorepo, Desktop App, And Cloud Service

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `apps/desktop/package.json`
- Create: `apps/desktop/index.html`
- Create: `apps/desktop/tsconfig.json`
- Create: `apps/desktop/vite.config.ts`
- Create: `apps/desktop/src/main.tsx`
- Create: `apps/desktop/src/App.tsx`
- Create: `apps/desktop/src/app/AppShell.tsx`
- Create: `apps/desktop/src/app/AppShell.test.tsx`
- Create: `apps/desktop/src/test/setup.ts`
- Create: `apps/desktop/src/styles/global.css`
- Create: `services/cloud/package.json`
- Create: `services/cloud/tsconfig.json`
- Create: `services/cloud/src/app.ts`
- Create: `services/cloud/src/server.ts`
- Create: `services/cloud/src/routes/health.ts`
- Create: `services/cloud/src/app.test.ts`

- [ ] **Step 1: Create the workspace manifests and package skeletons**

```json
// package.json
{
  "name": "tasklist-pro",
  "private": true,
  "packageManager": "pnpm@10.11.0",
  "scripts": {
    "dev:desktop": "pnpm --filter @tasklist/desktop tauri dev",
    "dev:cloud": "pnpm --filter @tasklist/cloud dev",
    "build": "pnpm -r build",
    "test": "pnpm -r test"
  }
}
```

```yaml
# pnpm-workspace.yaml
packages:
  - apps/*
  - services/*
  - packages/*
```

```json
// tsconfig.base.json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@tasklist/core": ["packages/core/src/index.ts"],
      "@tasklist/sync": ["packages/sync/src/index.ts"],
      "@tasklist/db": ["packages/db/src/index.ts"]
    }
  }
}
```

Create the frontend shell from Vite and add the cloud package:

```bash
pnpm create vite apps/desktop --template react-ts
mkdir -p services/cloud/src
```

- [ ] **Step 2: Add a failing desktop smoke test and a failing cloud health test**

```tsx
// apps/desktop/src/app/AppShell.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('renders the task workbench frame', () => {
    render(<AppShell />);

    expect(screen.getByRole('banner', { name: 'Task workbench' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Add a task and press Enter')).toBeInTheDocument();
  });
});
```

```ts
// services/cloud/src/app.test.ts
import { describe, expect, it } from 'vitest';

import { buildApp } from './app';

describe('cloud app', () => {
  it('responds to GET /health', async () => {
    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });
});
```

- [ ] **Step 3: Run the tests and verify both fail because the app shells do not exist yet**

Run:

```bash
pnpm install
pnpm test -- --run apps/desktop/src/app/AppShell.test.tsx services/cloud/src/app.test.ts
```

Expected: `FAIL` because `AppShell` and `buildApp` are not implemented

- [ ] **Step 4: Implement the minimal desktop and cloud shells**

```json
// apps/desktop/package.json
{
  "name": "@tasklist/desktop",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -p tsconfig.json && vite build",
    "test": "vitest",
    "tauri": "tauri"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "@testing-library/jest-dom": "^6.4.8",
    "@testing-library/react": "^16.0.1",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "typescript": "^5.5.4",
    "vite": "^5.4.8",
    "vitest": "^2.0.5"
  }
}
```

```ts
// apps/desktop/vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts'
  },
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    watch: {
      ignored: ['**/src-tauri/**']
    }
  },
  build: {
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
    minify: !process.env.TAURI_ENV_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG
  }
});
```

```tsx
// apps/desktop/src/app/AppShell.tsx
export function AppShell() {
  return (
    <div className="app-shell">
      <header aria-label="Task workbench" className="app-shell__header">
        <input
          aria-label="Quick entry"
          className="app-shell__input"
          placeholder="Add a task and press Enter"
        />
      </header>
    </div>
  );
}
```

```tsx
// apps/desktop/src/App.tsx
import { AppShell } from './app/AppShell';

export default function App() {
  return <AppShell />;
}
```

```tsx
// apps/desktop/src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './App';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

```ts
// apps/desktop/src/test/setup.ts
import '@testing-library/jest-dom/vitest';
```

```css
/* apps/desktop/src/styles/global.css */
:root {
  color-scheme: dark;
  font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
  background: #101318;
  color: #edf3f9;
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  margin: 0;
  min-height: 100%;
}

body {
  min-height: 100vh;
}

.app-shell {
  min-height: 100vh;
  padding: 24px;
}

.app-shell__header {
  display: flex;
}

.app-shell__input {
  width: 100%;
  border: 1px solid #313844;
  background: #171c22;
  color: inherit;
  padding: 14px 16px;
}
```

```json
// services/cloud/package.json
{
  "name": "@tasklist/cloud",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.json",
    "test": "vitest run"
  },
  "dependencies": {
    "fastify": "^5.0.0"
  },
  "devDependencies": {
    "tsx": "^4.16.2",
    "typescript": "^5.5.4",
    "vitest": "^2.0.5"
  }
}
```

```ts
// services/cloud/src/routes/health.ts
import type { FastifyInstance } from 'fastify';

export async function registerHealthRoutes(app: FastifyInstance) {
  app.get('/health', async () => ({ ok: true }));
}
```

```ts
// services/cloud/src/app.ts
import fastify from 'fastify';

import { registerHealthRoutes } from './routes/health';

export function buildApp() {
  const app = fastify();
  void registerHealthRoutes(app);
  return app;
}
```

```ts
// services/cloud/src/server.ts
import { buildApp } from './app';

const app = buildApp();

app.listen({ host: '0.0.0.0', port: 8787 }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
```

- [ ] **Step 5: Run tests and smoke builds**

Run:

```bash
pnpm test -- --run apps/desktop/src/app/AppShell.test.tsx services/cloud/src/app.test.ts
pnpm --filter @tasklist/desktop build
pnpm --filter @tasklist/cloud build
```

Expected:

- both tests `PASS`
- desktop Vite build succeeds
- cloud TypeScript build succeeds

- [ ] **Step 6: Commit the bootstrap**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json apps/desktop services/cloud
git commit -m "feat: bootstrap desktop and cloud workspaces"
```

### Task 2: Create Shared Domain And Sync Packages Before Any Real UI Or Transport Logic

**Files:**
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/core/src/task.ts`
- Create: `packages/core/src/workbench.ts`
- Create: `packages/core/src/workbench.test.ts`
- Create: `packages/sync/package.json`
- Create: `packages/sync/tsconfig.json`
- Create: `packages/sync/src/index.ts`
- Create: `packages/sync/src/messages.ts`
- Create: `packages/sync/src/http.ts`
- Create: `packages/sync/src/transports.ts`
- Create: `packages/sync/src/http.test.ts`

- [ ] **Step 1: Write failing tests for task filtering and sync payload creation**

```ts
// packages/core/src/workbench.test.ts
import { describe, expect, it } from 'vitest';

import { filterTasks } from './workbench';

describe('filterTasks', () => {
  it('keeps only matching only-mine, search, and version rows', () => {
    const tasks = [
      {
        id: 'task-1',
        workspaceId: 'ws-1',
        title: 'Ship workbench shell',
        priority: 'S',
        status: 'doing',
        pinned: true,
        sortIndex: 10,
        assigneeId: 'me',
        assigneeName: 'Me',
        versionId: 'v1',
        versionName: 'v1.0',
        attachmentCount: 1,
        hasAlert: false,
        updatedAt: '2026-05-14T10:00:00.000Z'
      },
      {
        id: 'task-2',
        workspaceId: 'ws-1',
        title: 'Write cloud sync docs',
        priority: 'B',
        status: 'todo',
        pinned: false,
        sortIndex: 20,
        assigneeId: null,
        assigneeName: null,
        versionId: null,
        versionName: null,
        attachmentCount: 0,
        hasAlert: false,
        updatedAt: '2026-05-14T10:05:00.000Z'
      }
    ];

    const result = filterTasks(tasks, {
      onlyMine: true,
      search: 'workbench',
      versionId: 'v1',
      currentAssigneeId: 'me'
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('task-1');
  });
});
```

```ts
// packages/sync/src/http.test.ts
import { describe, expect, it } from 'vitest';

import { createSnapshotResponse } from './http';

describe('createSnapshotResponse', () => {
  it('returns a snapshot payload for one workspace', () => {
    const response = createSnapshotResponse('ws-1', [], 'cursor-1');

    expect(response.workspaceId).toBe('ws-1');
    expect(response.cursor).toBe('cursor-1');
    expect(response.tasks).toEqual([]);
  });
});
```

- [ ] **Step 2: Run shared package tests and verify they fail because the shared modules do not exist**

Run:

```bash
pnpm test -- --run packages/core/src/workbench.test.ts packages/sync/src/http.test.ts
```

Expected: `FAIL` because `filterTasks` and `createSnapshotResponse` are missing

- [ ] **Step 3: Implement shared domain types, filters, and sync contracts**

```ts
// packages/core/src/task.ts
export type TaskPriority = 'S' | 'A' | 'B' | 'C';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'accepted';

export type TaskRecord = {
  id: string;
  workspaceId: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  pinned: boolean;
  sortIndex: number;
  assigneeId: string | null;
  assigneeName: string | null;
  versionId: string | null;
  versionName: string | null;
  attachmentCount: number;
  hasAlert: boolean;
  updatedAt: string;
};

export type WorkbenchFilters = {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
  currentAssigneeId: string | null;
};
```

```ts
// packages/core/src/workbench.ts
import type { TaskRecord, WorkbenchFilters } from './task';

export function filterTasks(tasks: TaskRecord[], filters: WorkbenchFilters) {
  return tasks.filter((task) => {
    const matchesMine =
      !filters.onlyMine || task.assigneeId === filters.currentAssigneeId;
    const matchesSearch =
      filters.search.length === 0 ||
      task.title.toLowerCase().includes(filters.search.toLowerCase());
    const matchesVersion =
      filters.versionId === null || task.versionId === filters.versionId;

    return matchesMine && matchesSearch && matchesVersion;
  });
}
```

```ts
// packages/sync/src/messages.ts
import type { TaskRecord } from '@tasklist/core';

export type SyncChannel = 'local' | 'lan' | 'cloud';
export type SyncAction = 'snapshot' | 'upsert' | 'delete' | 'reorder' | 'presence' | 'assignment';

export type SyncEnvelope = {
  channel: SyncChannel;
  action: SyncAction;
  workspaceId: string;
  entityType: 'task';
  entityId: string;
  createdAt: string;
  payload: TaskRecord;
};
```

```ts
// packages/sync/src/http.ts
import type { TaskRecord } from '@tasklist/core';
import type { SyncEnvelope } from './messages';

export type SnapshotResponse = {
  workspaceId: string;
  cursor: string | null;
  tasks: TaskRecord[];
};

export type UpsertRequest = {
  workspaceId: string;
  messages: SyncEnvelope[];
};

export type UpsertResponse = {
  accepted: string[];
  cursor: string;
};

export function createSnapshotResponse(
  workspaceId: string,
  tasks: TaskRecord[],
  cursor: string | null
): SnapshotResponse {
  return { workspaceId, tasks, cursor };
}
```

```ts
// packages/sync/src/transports.ts
import type { SnapshotResponse, UpsertRequest, UpsertResponse } from './http';

export interface SyncTransport {
  channel: 'lan' | 'cloud';
  fetchSnapshot(workspaceId: string): Promise<SnapshotResponse>;
  pushUpserts(request: UpsertRequest): Promise<UpsertResponse>;
}
```

```ts
// packages/core/src/index.ts
export * from './task';
export * from './workbench';
```

```ts
// packages/sync/src/index.ts
export * from './messages';
export * from './http';
export * from './transports';
```

- [ ] **Step 4: Run the shared package tests**

Run:

```bash
pnpm test -- --run packages/core/src/workbench.test.ts packages/sync/src/http.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the shared contracts**

```bash
git add packages/core packages/sync
git commit -m "feat: add shared task and sync contracts"
```

### Task 3: Add The SQLite Package And Tauri SQL Plugin Integration Before Wiring The UI

**Files:**
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/src/sql.ts`
- Create: `packages/db/src/migrations.ts`
- Create: `packages/db/src/taskRepository.ts`
- Create: `packages/db/src/taskRepository.test.ts`
- Create: `apps/desktop/src/lib/database.ts`
- Create: `apps/desktop/src-tauri/Cargo.toml`
- Create: `apps/desktop/src-tauri/build.rs`
- Create: `apps/desktop/src-tauri/src/main.rs`
- Create: `apps/desktop/src-tauri/src/lib.rs`
- Create: `apps/desktop/src-tauri/tauri.conf.json`

- [ ] **Step 1: Write a failing repository test for task listing and creation**

```ts
// packages/db/src/taskRepository.test.ts
import { describe, expect, it } from 'vitest';

import { createTask, listTasks } from './taskRepository';

describe('taskRepository', () => {
  it('creates a new task with local-first defaults', async () => {
    const executed: Array<{ sql: string; bind?: unknown[] }> = [];
    const db = {
      async execute(sql: string, bind?: unknown[]) {
        executed.push({ sql, bind });
        return 1;
      },
      async select() {
        return [];
      }
    };

    await createTask(db, {
      id: 'task-1',
      workspaceId: 'ws-1',
      title: 'Ship workbench shell',
      assigneeId: 'me',
      assigneeName: 'Me'
    });

    expect(executed[0].sql).toContain('INSERT INTO tasks');
  });

  it('lists tasks ordered by pinned and sort index', async () => {
    const db = {
      async execute() {
        return 0;
      },
      async select() {
        return [
          {
            id: 'task-1',
            workspace_id: 'ws-1',
            title: 'Ship workbench shell',
            priority: 'S',
            status: 'doing',
            pinned: 1,
            sort_index: 10,
            assignee_id: 'me',
            assignee_name: 'Me',
            version_id: null,
            version_name: null,
            attachment_count: 0,
            has_alert: 0,
            updated_at: '2026-05-14T10:00:00.000Z'
          }
        ];
      }
    };

    const tasks = await listTasks(db, 'ws-1');
    expect(tasks[0].title).toBe('Ship workbench shell');
  });
});
```

- [ ] **Step 2: Run the repository test and verify it fails because the database package is missing**

Run:

```bash
pnpm test -- --run packages/db/src/taskRepository.test.ts
```

Expected: `FAIL` because `createTask` and `listTasks` are not implemented

- [ ] **Step 3: Implement the shared SQLite layer and the Tauri SQL adapter**

```ts
// packages/db/src/sql.ts
export interface SqlExecutor {
  execute(sql: string, bind?: unknown[]): Promise<number>;
  select<T>(sql: string, bind?: unknown[]): Promise<T[]>;
}
```

```ts
// packages/db/src/migrations.ts
export const migrations = [
  `
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    title TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    sort_index INTEGER NOT NULL,
    assignee_id TEXT,
    assignee_name TEXT,
    version_id TEXT,
    version_name TEXT,
    attachment_count INTEGER NOT NULL DEFAULT 0,
    has_alert INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS settings (
    workspace_id TEXT PRIMARY KEY,
    only_mine INTEGER NOT NULL DEFAULT 0,
    version_filter TEXT,
    cloud_base_url TEXT
  );
  `
];
```

```ts
// packages/db/src/taskRepository.ts
import type { TaskRecord } from '@tasklist/core';
import type { SqlExecutor } from './sql';

type TaskRow = {
  id: string;
  workspace_id: string;
  title: string;
  priority: TaskRecord['priority'];
  status: TaskRecord['status'];
  pinned: number;
  sort_index: number;
  assignee_id: string | null;
  assignee_name: string | null;
  version_id: string | null;
  version_name: string | null;
  attachment_count: number;
  has_alert: number;
  updated_at: string;
};

function mapTaskRow(row: TaskRow): TaskRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    priority: row.priority,
    status: row.status,
    pinned: row.pinned === 1,
    sortIndex: row.sort_index,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    versionId: row.version_id,
    versionName: row.version_name,
    attachmentCount: row.attachment_count,
    hasAlert: row.has_alert === 1,
    updatedAt: row.updated_at
  };
}

export async function listTasks(db: SqlExecutor, workspaceId: string) {
  const rows = await db.select<TaskRow>(
    `
    SELECT *
    FROM tasks
    WHERE workspace_id = ? AND deleted_at IS NULL
    ORDER BY pinned DESC, sort_index ASC, updated_at DESC
    `,
    [workspaceId]
  );

  return rows.map(mapTaskRow);
}

export async function createTask(
  db: SqlExecutor,
  input: {
    id: string;
    workspaceId: string;
    title: string;
    assigneeId: string | null;
    assigneeName: string | null;
  }
) {
  const now = new Date().toISOString();

  await db.execute(
    `
    INSERT INTO tasks (
      id, workspace_id, title, priority, status, pinned, sort_index,
      assignee_id, assignee_name, version_id, version_name,
      attachment_count, has_alert, updated_at
    ) VALUES (?, ?, ?, 'C', 'todo', 0, 0, ?, ?, NULL, NULL, 0, 0, ?)
    `,
    [input.id, input.workspaceId, input.title, input.assigneeId, input.assigneeName, now]
  );
}
```

```ts
// apps/desktop/src/lib/database.ts
import Database from '@tauri-apps/plugin-sql';
import type { SqlExecutor } from '@tasklist/db';

let sharedDb: Promise<SqlExecutor> | null = null;

export function loadDesktopDatabase(): Promise<SqlExecutor> {
  if (sharedDb) {
    return sharedDb;
  }

  sharedDb = Database.load('sqlite:tasklist.db').then((db) => ({
    async execute(sql: string, bind?: unknown[]) {
      await db.execute(sql, bind);
      return 1;
    },
    async select<T>(sql: string, bind?: unknown[]) {
      return db.select<T>(sql, bind);
    }
  }));

  return sharedDb;
}
```

```toml
# apps/desktop/src-tauri/Cargo.toml
[package]
name = "tasklist_desktop"
version = "0.1.0"
edition = "2021"

[build-dependencies]
tauri-build = { version = "2.0.0", features = [] }

[dependencies]
tauri = { version = "2.0.0", features = [] }
tauri-plugin-sql = { version = "2.0.0", features = ["sqlite"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
```

```rust
// apps/desktop/src-tauri/src/lib.rs
use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "create_tasks_table",
            sql: r#"
              CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL,
                title TEXT NOT NULL,
                priority TEXT NOT NULL,
                status TEXT NOT NULL,
                pinned INTEGER NOT NULL DEFAULT 0,
                sort_index INTEGER NOT NULL,
                assignee_id TEXT,
                assignee_name TEXT,
                version_id TEXT,
                version_name TEXT,
                attachment_count INTEGER NOT NULL DEFAULT 0,
                has_alert INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL,
                deleted_at TEXT
              );
            "#,
            kind: MigrationKind::Up,
        }
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:tasklist.db", migrations)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tasklist desktop");
}
```

```rust
// apps/desktop/src-tauri/src/main.rs
fn main() {
    tasklist_desktop::run();
}
```

```json
// apps/desktop/src-tauri/tauri.conf.json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "TaskList Pro",
  "version": "0.1.0",
  "identifier": "com.tasklist.pro",
  "build": {
    "beforeDevCommand": "pnpm dev",
    "beforeBuildCommand": "pnpm build",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [
      {
        "title": "TaskList Pro",
        "width": 1320,
        "height": 900,
        "resizable": true
      }
    ]
  }
}
```

- [ ] **Step 4: Run the repository test and the desktop build**

Run:

```bash
pnpm test -- --run packages/db/src/taskRepository.test.ts
pnpm --filter @tasklist/desktop build
```

Expected:

- repository test `PASS`
- desktop build succeeds with the Tauri SQL guest package installed

- [ ] **Step 5: Commit the database layer**

```bash
git add packages/db apps/desktop/src/lib/database.ts apps/desktop/src-tauri
git commit -m "feat: add local sqlite layer and tauri sql setup"
```

### Task 4: Build The Desktop Workbench UI On Top Of Shared Types And Local SQLite

**Files:**
- Create: `apps/desktop/src/components/StatusCorner.tsx`
- Create: `apps/desktop/src/components/QuickEntryBar.tsx`
- Create: `apps/desktop/src/components/ToolbarFilters.tsx`
- Create: `apps/desktop/src/components/VersionFilterPopover.tsx`
- Create: `apps/desktop/src/components/TaskList.tsx`
- Create: `apps/desktop/src/components/TaskRow.tsx`
- Create: `apps/desktop/src/components/TaskActionStrip.tsx`
- Create: `apps/desktop/src/components/TaskDetailDrawer.tsx`
- Create: `apps/desktop/src/components/EmptyState.tsx`
- Create: `apps/desktop/src/state/useWorkbenchController.ts`
- Create: `apps/desktop/src/styles/tokens.css`
- Create: `apps/desktop/src/styles/workbench.css`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`
- Create: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`

- [ ] **Step 1: Expand the UI tests to describe the approved workbench shape**

```tsx
// apps/desktop/src/app/AppShell.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('renders the desktop workbench controls', () => {
    render(<AppShell />);

    expect(screen.getByRole('button', { name: 'Workspace context' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Add a task and press Enter')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Only my tasks' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filter by version' })).toBeInTheDocument();
  });
});
```

```tsx
// apps/desktop/src/app/WorkbenchInteractions.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('Workbench interactions', () => {
  it('focuses quick entry when the user presses N outside edit mode', () => {
    render(<AppShell />);

    fireEvent.keyDown(window, { key: 'n' });

    expect(screen.getByLabelText('Quick entry')).toHaveFocus();
  });
});
```

- [ ] **Step 2: Run the UI tests and verify they fail because the workbench components do not exist**

Run:

```bash
pnpm test -- --run apps/desktop/src/app/AppShell.test.tsx apps/desktop/src/app/WorkbenchInteractions.test.tsx
```

Expected: `FAIL` because `StatusCorner`, filters, and shortcut behavior are missing

- [ ] **Step 3: Implement the controller, components, and dense industrial workbench UI**

```tsx
// apps/desktop/src/state/useWorkbenchController.ts
import { useEffect, useMemo, useRef, useState } from 'react';

import { filterTasks, type TaskRecord } from '@tasklist/core';
import { createTask, listTasks } from '@tasklist/db';

import { loadDesktopDatabase } from '../lib/database';

const workspaceId = 'local-workspace';
const currentAssigneeId = 'me';

export function useWorkbenchController() {
  const quickEntryRef = useRef<HTMLInputElement | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [syncLabel, setSyncLabel] = useState('LOCAL READY');

  useEffect(() => {
    void (async () => {
      const db = await loadDesktopDatabase();
      const rows = await listTasks(db, workspaceId);
      setTasks(rows);
      setSelectedTaskId(rows[0]?.id ?? null);
    })();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if (!isEditable && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        quickEntryRef.current?.focus();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleTasks = useMemo(
    () =>
      filterTasks(tasks, {
        onlyMine,
        search,
        versionId,
        currentAssigneeId
      }),
    [tasks, onlyMine, search, versionId]
  );

  async function submitQuickEntry() {
    const title = draftTitle.trim();
    if (title.length === 0) {
      return;
    }

    const db = await loadDesktopDatabase();
    const nextTaskId = `task-${crypto.randomUUID()}`;
    await createTask(db, {
      id: nextTaskId,
      workspaceId,
      title,
      assigneeId: currentAssigneeId,
      assigneeName: 'Me'
    });

    const rows = await listTasks(db, workspaceId);
    setTasks(rows);
    setSelectedTaskId(nextTaskId);
    setDraftTitle('');
    setSyncLabel('LOCAL CHANGED');
  }

  return {
    draftTitle,
    setDraftTitle,
    search,
    setSearch,
    onlyMine,
    setOnlyMine,
    versionId,
    setVersionId,
    visibleTasks,
    selectedTaskId,
    setSelectedTaskId,
    drawerOpen,
    setDrawerOpen,
    quickEntryRef,
    syncLabel,
    selectedTask: tasks.find((task) => task.id === selectedTaskId) ?? null,
    submitQuickEntry
  };
}
```

```tsx
// apps/desktop/src/components/StatusCorner.tsx
import { useState } from 'react';

type StatusCornerProps = {
  workspaceName: string;
  channel: 'LOCAL' | 'LAN' | 'CLOUD';
  health: 'healthy' | 'warning' | 'error';
  syncLabel: string;
};

export function StatusCorner({ workspaceName, channel, health, syncLabel }: StatusCornerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`status-corner-wrap status-corner-wrap--${health}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button aria-label="Workspace context" className="status-corner" type="button">
        <span>{workspaceName}</span>
        <span>{channel}</span>
        <span className="status-corner__dot" />
      </button>
      {open ? (
        <section className="status-hover-card">
          <p>Sync status</p>
          <strong>{syncLabel}</strong>
          <p>Pending mutations</p>
          <strong>0</strong>
          <p>Connection</p>
          <strong>{channel}</strong>
        </section>
      ) : null}
    </div>
  );
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { QuickEntryBar } from '../components/QuickEntryBar';
import { StatusCorner } from '../components/StatusCorner';
import { TaskDetailDrawer } from '../components/TaskDetailDrawer';
import { TaskList } from '../components/TaskList';
import { ToolbarFilters } from '../components/ToolbarFilters';
import { useWorkbenchController } from '../state/useWorkbenchController';
import '../styles/tokens.css';
import '../styles/workbench.css';

export function AppShell() {
  const controller = useWorkbenchController();

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          channel="LOCAL"
          health="healthy"
          syncLabel={controller.syncLabel}
          workspaceName="Design Lab"
        />
        <QuickEntryBar
          ref={controller.quickEntryRef}
          value={controller.draftTitle}
          onChange={controller.setDraftTitle}
          onSubmit={controller.submitQuickEntry}
        />
        <ToolbarFilters
          onlyMine={controller.onlyMine}
          search={controller.search}
          versionId={controller.versionId}
          onOnlyMineChange={controller.setOnlyMine}
          onSearchChange={controller.setSearch}
          onVersionChange={controller.setVersionId}
        />
      </header>
      <main className="workbench__body">
        <TaskList
          selectedTaskId={controller.selectedTaskId}
          tasks={controller.visibleTasks}
          onOpenDrawer={() => controller.setDrawerOpen(true)}
          onSelect={controller.setSelectedTaskId}
        />
        <TaskDetailDrawer
          isOpen={controller.drawerOpen}
          task={controller.selectedTask}
          onClose={() => controller.setDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
```

Implement the remaining component files to match the approved design:

- `QuickEntryBar.tsx`: forward-ref input with submit on Enter
- `ToolbarFilters.tsx`: `Only my tasks` switch, `VersionFilterPopover`, and search box
- `TaskList.tsx`: render `EmptyState` when `tasks.length === 0`, else render `TaskRow[]`
- `TaskRow.tsx`: dense row with priority signal, title, status, assignee, attachments, version, and alert
- `TaskActionStrip.tsx`: `Pin`, `Mine`, `Attach`, `More`
- `TaskDetailDrawer.tsx`: attachments, assignment, version, and sync sections
- `workbench.css`: deep graphite background, hard borders, compact row density, right drawer panel

- [ ] **Step 4: Run the desktop UI tests**

Run:

```bash
pnpm test -- --run apps/desktop/src/app/AppShell.test.tsx apps/desktop/src/app/WorkbenchInteractions.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the desktop workbench UI**

```bash
git add apps/desktop/src
git commit -m "feat: build tauri desktop workbench ui"
```

### Task 5: Implement The Node.js Cloud Sync Service With Shared Contracts

**Files:**
- Create: `services/cloud/src/routes/sync.ts`
- Create: `services/cloud/src/storage/memoryWorkspaceStore.ts`
- Modify: `services/cloud/src/app.ts`
- Modify: `services/cloud/src/app.test.ts`

- [ ] **Step 1: Add failing tests for snapshot and upsert sync endpoints**

```ts
// services/cloud/src/app.test.ts
import { describe, expect, it } from 'vitest';

import { buildApp } from './app';

describe('cloud app', () => {
  it('returns a workspace snapshot', async () => {
    const app = buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/sync/snapshot/ws-1'
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ workspaceId: 'ws-1', tasks: [] });
  });

  it('accepts task upserts', async () => {
    const app = buildApp();
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/sync/upsert',
      payload: {
        workspaceId: 'ws-1',
        messages: [
          {
            channel: 'cloud',
            action: 'upsert',
            workspaceId: 'ws-1',
            entityType: 'task',
            entityId: 'task-1',
            createdAt: '2026-05-14T10:00:00.000Z',
            payload: {
              id: 'task-1',
              workspaceId: 'ws-1',
              title: 'Ship workbench shell',
              priority: 'S',
              status: 'doing',
              pinned: false,
              sortIndex: 0,
              assigneeId: 'me',
              assigneeName: 'Me',
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: '2026-05-14T10:00:00.000Z'
            }
          }
        ]
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().accepted).toEqual(['task-1']);
  });
});
```

- [ ] **Step 2: Run the cloud tests and verify they fail because the sync routes do not exist**

Run:

```bash
pnpm test -- --run services/cloud/src/app.test.ts
```

Expected: `FAIL` because `/api/v1/sync/snapshot/:workspaceId` and `/api/v1/sync/upsert` are not registered

- [ ] **Step 3: Implement the shared-contract cloud sync routes**

```ts
// services/cloud/src/storage/memoryWorkspaceStore.ts
import type { TaskRecord } from '@tasklist/core';

const tasksByWorkspace = new Map<string, Map<string, TaskRecord>>();

export function listWorkspaceTasks(workspaceId: string) {
  return [...(tasksByWorkspace.get(workspaceId)?.values() ?? [])];
}

export function upsertWorkspaceTasks(workspaceId: string, tasks: TaskRecord[]) {
  const workspace = tasksByWorkspace.get(workspaceId) ?? new Map<string, TaskRecord>();

  for (const task of tasks) {
    workspace.set(task.id, task);
  }

  tasksByWorkspace.set(workspaceId, workspace);
}
```

```ts
// services/cloud/src/routes/sync.ts
import type { FastifyInstance } from 'fastify';
import { createSnapshotResponse, type UpsertRequest } from '@tasklist/sync';

import { listWorkspaceTasks, upsertWorkspaceTasks } from '../storage/memoryWorkspaceStore';

export async function registerSyncRoutes(app: FastifyInstance) {
  app.get('/api/v1/sync/snapshot/:workspaceId', async (request) => {
    const workspaceId = (request.params as { workspaceId: string }).workspaceId;
    return createSnapshotResponse(workspaceId, listWorkspaceTasks(workspaceId), null);
  });

  app.post('/api/v1/sync/upsert', async (request) => {
    const body = request.body as UpsertRequest;
    const tasks = body.messages.map((message) => message.payload);
    upsertWorkspaceTasks(body.workspaceId, tasks);

    return {
      accepted: tasks.map((task) => task.id),
      cursor: new Date().toISOString()
    };
  });
}
```

```ts
// services/cloud/src/app.ts
import fastify from 'fastify';

import { registerHealthRoutes } from './routes/health';
import { registerSyncRoutes } from './routes/sync';

export function buildApp() {
  const app = fastify();
  void registerHealthRoutes(app);
  void registerSyncRoutes(app);
  return app;
}
```

- [ ] **Step 4: Run the cloud tests**

Run:

```bash
pnpm test -- --run services/cloud/src/app.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the cloud sync service**

```bash
git add services/cloud
git commit -m "feat: add cloud sync endpoints"
```

### Task 6: Add The Desktop Cloud Sync Adapter And Status Feedback Layer

**Files:**
- Create: `apps/desktop/src/lib/cloudSyncClient.ts`
- Create: `apps/desktop/src/lib/syncEngine.ts`
- Modify: `apps/desktop/src/state/useWorkbenchController.ts`
- Modify: `apps/desktop/src/components/StatusCorner.tsx`
- Modify: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`

- [ ] **Step 1: Add a failing interaction test for cloud status feedback**

```tsx
// apps/desktop/src/app/WorkbenchInteractions.test.tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppShell } from './AppShell';

describe('Workbench interactions', () => {
  it('shows sync details in the workspace status hover card', async () => {
    render(<AppShell />);

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Workspace context' }));

    expect(screen.getByText('Sync status')).toBeInTheDocument();
    expect(screen.getByText('Pending mutations')).toBeInTheDocument();
  });

  it('switches to syncing state when local changes are flushed to cloud', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ accepted: ['task-1'], cursor: 'cursor-1' })
      })
    );

    render(<AppShell />);

    fireEvent.change(screen.getByLabelText('Quick entry'), {
      target: { value: 'Sync this task' }
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Quick task entry' }));

    await waitFor(() => {
      expect(screen.getByText('CLOUD SYNCED')).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the interaction test and verify it fails because cloud sync wiring is not implemented**

Run:

```bash
pnpm test -- --run apps/desktop/src/app/WorkbenchInteractions.test.tsx
```

Expected: `FAIL` because the cloud sync layer does not update status labels

- [ ] **Step 3: Implement the cloud sync client and state transition logic**

```ts
// apps/desktop/src/lib/cloudSyncClient.ts
import type { SnapshotResponse, SyncEnvelope, UpsertRequest, UpsertResponse } from '@tasklist/sync';

const baseUrl = import.meta.env.VITE_CLOUD_BASE_URL ?? 'http://localhost:8787';

export async function fetchCloudSnapshot(workspaceId: string): Promise<SnapshotResponse> {
  const response = await fetch(`${baseUrl}/api/v1/sync/snapshot/${workspaceId}`);
  if (!response.ok) {
    throw new Error('snapshot failed');
  }

  return response.json();
}

export async function pushCloudUpserts(
  workspaceId: string,
  messages: SyncEnvelope[]
): Promise<UpsertResponse> {
  const body: UpsertRequest = { workspaceId, messages };
  const response = await fetch(`${baseUrl}/api/v1/sync/upsert`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error('upsert failed');
  }

  return response.json();
}
```

```ts
// apps/desktop/src/lib/syncEngine.ts
import type { TaskRecord } from '@tasklist/core';
import type { SyncEnvelope } from '@tasklist/sync';

import { pushCloudUpserts } from './cloudSyncClient';

export function buildTaskUpsert(workspaceId: string, task: TaskRecord): SyncEnvelope {
  return {
    channel: 'cloud',
    action: 'upsert',
    workspaceId,
    entityType: 'task',
    entityId: task.id,
    createdAt: new Date().toISOString(),
    payload: task
  };
}

export async function flushTaskUpsert(workspaceId: string, task: TaskRecord) {
  return pushCloudUpserts(workspaceId, [buildTaskUpsert(workspaceId, task)]);
}
```

```ts
// apps/desktop/src/state/useWorkbenchController.ts
import { flushTaskUpsert } from '../lib/syncEngine';

// inside submitQuickEntry after rows load
const createdTask = rows.find((task) => task.id === nextTaskId);
if (createdTask) {
  try {
    setSyncLabel('SYNCING');
    await flushTaskUpsert(workspaceId, createdTask);
    setSyncLabel('CLOUD SYNCED');
  } catch {
    setSyncLabel('SYNC FAILED');
  }
}
```

Update the status corner health prop from static `healthy` to derived state:

```tsx
health={
  controller.syncLabel === 'SYNC FAILED'
    ? 'error'
    : controller.syncLabel === 'SYNCING'
      ? 'warning'
      : 'healthy'
}
```

- [ ] **Step 4: Run the desktop interaction tests, cloud tests, and production builds**

Run:

```bash
pnpm test -- --run
pnpm --filter @tasklist/desktop build
pnpm --filter @tasklist/cloud build
```

Expected:

- all tests `PASS`
- desktop build succeeds
- cloud build succeeds

- [ ] **Step 5: Commit the sync integration**

```bash
git add apps/desktop/src services/cloud/src packages/*
git commit -m "feat: add desktop cloud sync status flow"
```

## Self-Review

### Spec Coverage

- `桌面高密度任务工作台`: covered by Task 4
- `左上状态角标 + hover 状态层`: covered by Task 4 and Task 6
- `顶部快速输入条`: covered by Task 4
- `主任务流 + 详情抽屉`: covered by Task 4
- `只看我的任务 / 版本筛选 / 搜索`: covered by Task 4
- `本地数据库层`: covered by Task 3
- `Cloud 服务`: covered by Task 5
- `Cloud 同步协议与状态反馈`: covered by Task 2, Task 5, and Task 6
- `LAN / Cloud 协议边界`: covered by Task 2 through `SyncTransport` and channel enums

### Known Deferred Scope

- Full `LAN` runtime transport is intentionally deferred
- Attachment upload and preview backend is intentionally deferred
- Cloud persistence beyond in-memory store is intentionally deferred

### Placeholder Scan

- No `TBD`
- No `TODO`
- No “implement later”
- No undefined file paths or unnamed routes

### Type Consistency

- `TaskRecord` is defined once in `packages/core`
- sync request and response shapes live in `packages/sync`
- database executor shape lives in `packages/db`
- desktop and cloud both consume the same task and sync contracts
