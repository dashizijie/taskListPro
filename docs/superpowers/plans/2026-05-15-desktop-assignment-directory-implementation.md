# Desktop Assignment Directory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a real Desktop assignment entry that loads assignable targets from the active remote channel, caches them in SQLite, and lets a task be assigned or cleared through a popover.

**Architecture:** Keep task sync unchanged. Add a separate assignment-directory read path with a small remote client, a SQLite-backed repository, and controller-owned assignment actions. The UI stays dense: the existing `分配` button opens a compact popover that reads cached targets and writes `assigneeId` / `assigneeName` through the current local-first task mutation flow.

**Tech Stack:** React, TypeScript, Vite, Tauri v2, SQLite via `@tauri-apps/plugin-sql`, Fastify, Vitest, Testing Library, `@tasklist/core`

---

## File Structure

**Create**

- `apps/desktop/src/lib/assignmentDirectoryClient.ts`
- `apps/desktop/src/lib/assignmentDirectoryClient.test.ts`
- `apps/desktop/src/lib/assignmentDirectoryRepository.ts`
- `apps/desktop/src/lib/assignmentDirectoryRepository.test.ts`
- `apps/desktop/src/components/AssignmentPopover.tsx`
- `apps/desktop/src/components/AssignmentPopover.test.tsx`
- `docs/superpowers/specs/2026-05-15-desktop-assignment-directory-design.md` already exists; do not rewrite it during implementation

**Modify**

- `packages/core/src/index.ts`
- `services/cloud/src/index.ts`
- `services/cloud/test/routes.test.ts`
- `apps/desktop/src/lib/database.ts`
- `apps/desktop/src/lib/database.test.ts`
- `apps/desktop/src/app/AppShell.tsx`
- `apps/desktop/src/state/useWorkbenchController.ts`
- `apps/desktop/src/state/useWorkbenchController.test.tsx`
- `apps/desktop/src/components/TaskActionStrip.tsx`
- `apps/desktop/src/components/TaskRow.tsx`
- `apps/desktop/src/components/TaskList.tsx`
- `apps/desktop/src/components/TaskList.test.tsx`
- `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- `apps/desktop/src/styles/workbench.css`

## Current Repo Reality

- `packages/core/src/index.ts` already owns shared task types and `formatAssigneeName`.
- `services/cloud/src/index.ts` is an in-memory Fastify service with task snapshot/upsert routes only.
- `apps/desktop/src/lib/database.ts` currently persists `tasks` and `sync_state`, but no assignment directory cache.
- `apps/desktop/src/state/useWorkbenchController.ts` already owns local-first task mutations and sync orchestration.
- `apps/desktop/src/components/TaskActionStrip.tsx` still renders a placeholder `分配` button with no action.
- `apps/desktop/src/app/AppShell.tsx` already knows the active Desktop transport mode and base URLs.

## Scope For This Plan

This plan builds:

- a shared `AssignmentTarget` type
- a real Cloud directory endpoint for assignable targets
- a Desktop directory client that reads from the active channel base URL
- a SQLite cache for assignment targets
- a repository with remote-first and cached-fallback behavior
- controller state and actions for assignment directory loading and task assignment
- a compact Desktop assignment popover wired to the existing `分配` button

This plan does not build:

- Web assignment UI
- avatar rendering
- live presence subscriptions
- search within the directory
- full account/device deduplication
- assignment directory data merged into the task snapshot protocol

### Task 1: Add Shared Assignment Target Types And A Real Cloud Directory Endpoint

**Files:**
- Modify: `packages/core/src/index.ts`
- Modify: `services/cloud/src/index.ts`
- Modify: `services/cloud/test/routes.test.ts`

- [ ] **Step 1: Write the failing Cloud route test**

```ts
// services/cloud/test/routes.test.ts
it("returns assignment targets for a workspace", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/v1/assignment-targets/ws-1"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    workspaceId: "ws-1",
    targets: [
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
  });
});
```

- [ ] **Step 2: Run the Cloud route test to verify it fails**

Run:

```bash
corepack pnpm --filter @tasklist/cloud test -- test/routes.test.ts
```

Expected: `FAIL` because `/api/v1/assignment-targets/:workspaceId` does not exist yet and the shared type is missing.

- [ ] **Step 3: Add the shared type and Cloud endpoint**

```ts
// packages/core/src/index.ts
export const ASSIGNMENT_TARGET_KINDS = ["self", "member", "device"] as const;
export type AssignmentTargetKind = (typeof ASSIGNMENT_TARGET_KINDS)[number];

export const ASSIGNMENT_TARGET_SOURCES = ["cloud", "lan"] as const;
export type AssignmentTargetSource = (typeof ASSIGNMENT_TARGET_SOURCES)[number];

export interface AssignmentTarget {
  id: string;
  workspaceId: string;
  name: string;
  kind: AssignmentTargetKind;
  source: AssignmentTargetSource;
  clientType: string | null;
  online: boolean;
  lastSeenAt: string | null;
  isCurrent: boolean;
  sortOrder: number;
}
```

```ts
// services/cloud/src/index.ts
import type { AssignmentTarget } from "@tasklist/core";

type AssignmentTargetStore = Map<string, AssignmentTarget[]>;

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
        name: "LAN Host",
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

app.get<{ Params: { workspaceId: string } }>(
  "/api/v1/assignment-targets/:workspaceId",
  async (request) => {
    return {
      workspaceId: request.params.workspaceId,
      targets: assignmentTargets.get(request.params.workspaceId) ?? []
    };
  }
);
```

- [ ] **Step 4: Run the Cloud test to verify it passes**

Run:

```bash
corepack pnpm --filter @tasklist/cloud test -- test/routes.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the shared type and Cloud route**

```bash
git add packages/core/src/index.ts services/cloud/src/index.ts services/cloud/test/routes.test.ts
git commit -m "feat: add cloud assignment target directory route"
```

### Task 2: Add Desktop Assignment Target Cache And Repository

**Files:**
- Create: `apps/desktop/src/lib/assignmentDirectoryClient.ts`
- Create: `apps/desktop/src/lib/assignmentDirectoryClient.test.ts`
- Create: `apps/desktop/src/lib/assignmentDirectoryRepository.ts`
- Create: `apps/desktop/src/lib/assignmentDirectoryRepository.test.ts`
- Modify: `apps/desktop/src/lib/database.ts`
- Modify: `apps/desktop/src/lib/database.test.ts`

- [ ] **Step 1: Write the failing database and repository tests**

```ts
// apps/desktop/src/lib/database.test.ts
it("replaces assignment targets for one workspace", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();

  await database.replaceAssignmentTargets("ws-desktop", [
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
    }
  ]);

  expect(await database.listAssignmentTargets("ws-desktop")).toEqual([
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
    }
  ]);
});
```

```ts
// apps/desktop/src/lib/assignmentDirectoryRepository.test.ts
it("returns stale cached targets when remote refresh fails", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  await database.replaceAssignmentTargets("ws-desktop", [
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
    }
  ]);

  const repository = createAssignmentDirectoryRepository({
    database,
    fetchTargets: vi.fn().mockRejectedValue(new Error("offline"))
  });

  await expect(repository.refresh("ws-desktop")).resolves.toEqual({
    state: "stale",
    targets: [
      expect.objectContaining({
        id: "user-2",
        name: "Mina"
      })
    ]
  });
});
```

- [ ] **Step 2: Run the Desktop data-layer tests to verify they fail**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/database.test.ts src/lib/assignmentDirectoryRepository.test.ts
```

Expected: `FAIL` because the assignment-target table, database methods, and repository do not exist yet.

- [ ] **Step 3: Implement the SQLite cache, client, and repository**

```ts
// apps/desktop/src/lib/database.ts
import type { AssignmentTarget, TaskRecord } from "@tasklist/core";

const CREATE_ASSIGNMENT_TARGETS_TABLE_SQL = `
  create table if not exists assignment_targets (
    workspace_id text not null,
    id text not null,
    name text not null,
    kind text not null,
    source text not null,
    client_type text,
    online integer not null,
    last_seen_at text,
    is_current integer not null,
    sort_order integer not null,
    primary key (workspace_id, id)
  )
`;

const SELECT_ASSIGNMENT_TARGETS_SQL = `
  select
    workspace_id,
    id,
    name,
    kind,
    source,
    client_type,
    online,
    last_seen_at,
    is_current,
    sort_order
  from assignment_targets
  where workspace_id = ?
  order by is_current desc, online desc, sort_order asc, name asc
`;

const DELETE_ASSIGNMENT_TARGETS_SQL = `
  delete from assignment_targets
  where workspace_id = ?
`;

const INSERT_ASSIGNMENT_TARGET_SQL = `
  insert into assignment_targets (
    workspace_id,
    id,
    name,
    kind,
    source,
    client_type,
    online,
    last_seen_at,
    is_current,
    sort_order
  ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export interface DesktopDatabase {
  // existing methods...
  listAssignmentTargets(workspaceId: string): Promise<AssignmentTarget[]>;
  replaceAssignmentTargets(workspaceId: string, targets: AssignmentTarget[]): Promise<void>;
}
```

```ts
// apps/desktop/src/lib/assignmentDirectoryClient.ts
import type { AssignmentTarget, AssignmentTargetSource } from "@tasklist/core";

export function createAssignmentDirectoryClient(options: {
  baseUrl: string;
  source: AssignmentTargetSource;
  fetchImpl?: typeof fetch;
}) {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async fetchTargets(workspaceId: string): Promise<AssignmentTarget[]> {
      const response = await fetchImpl(
        `${options.baseUrl}/api/v1/assignment-targets/${workspaceId}`
      );

      if (!response.ok) {
        throw new Error(`assignment target request failed: ${response.status}`);
      }

      const body = (await response.json()) as {
        workspaceId: string;
        targets: AssignmentTarget[];
      };

      return body.targets.map((target) => ({
        ...target,
        workspaceId,
        source: options.source
      }));
    }
  };
}
```

```ts
// apps/desktop/src/lib/assignmentDirectoryRepository.ts
import type { AssignmentTarget } from "@tasklist/core";
import type { DesktopDatabase } from "./database";

export function createAssignmentDirectoryRepository(deps: {
  database: DesktopDatabase;
  fetchTargets: (workspaceId: string) => Promise<AssignmentTarget[]>;
}) {
  return {
    async loadCached(workspaceId: string) {
      return deps.database.listAssignmentTargets(workspaceId);
    },
    async refresh(workspaceId: string): Promise<{
      state: "idle" | "stale";
      targets: AssignmentTarget[];
    }> {
      try {
        const targets = await deps.fetchTargets(workspaceId);
        await deps.database.replaceAssignmentTargets(workspaceId, targets);
        return {
          state: "idle",
          targets: await deps.database.listAssignmentTargets(workspaceId)
        };
      } catch {
        return {
          state: "stale",
          targets: await deps.database.listAssignmentTargets(workspaceId)
        };
      }
    }
  };
}
```

- [ ] **Step 4: Run the Desktop data-layer tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/database.test.ts src/lib/assignmentDirectoryClient.test.ts src/lib/assignmentDirectoryRepository.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the Desktop cache and repository**

```bash
git add apps/desktop/src/lib/database.ts apps/desktop/src/lib/database.test.ts apps/desktop/src/lib/assignmentDirectoryClient.ts apps/desktop/src/lib/assignmentDirectoryClient.test.ts apps/desktop/src/lib/assignmentDirectoryRepository.ts apps/desktop/src/lib/assignmentDirectoryRepository.test.ts
git commit -m "feat: add desktop assignment target cache"
```

### Task 3: Extend The Desktop Controller With Assignment Directory State And Actions

**Files:**
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/state/useWorkbenchController.ts`
- Modify: `apps/desktop/src/state/useWorkbenchController.test.tsx`

- [ ] **Step 1: Write the failing controller tests**

```tsx
// apps/desktop/src/state/useWorkbenchController.test.tsx
it("hydrates cached assignment targets and refreshes stale state on remote failure", async () => {
  const database = createDesktopDatabase(createMemorySqlExecutor());
  await database.initialize();
  await database.replaceAssignmentTargets("ws-desktop", [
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
    }
  ]);

  const repository = {
    loadCached: vi.fn().mockResolvedValue(await database.listAssignmentTargets("ws-desktop")),
    refresh: vi.fn().mockResolvedValue({
      state: "stale",
      targets: await database.listAssignmentTargets("ws-desktop")
    })
  };

  render(
    <ControllerHarness
      database={database}
      assignmentDirectoryRepository={repository}
      syncWorkspace={vi.fn().mockResolvedValue(await settleSync(database, "ws-desktop:1"))}
    />
  );

  await screen.findByText("stale");
  await screen.findByText("Mina");
});

it("assigns a task to a selected target through the existing task sync flow", async () => {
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
      assigneeId: null,
      assigneeName: null,
      versionId: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-15T08:00:00.000Z"
    },
    { dirty: false, lastSyncedAt: null }
  );

  const repository = {
    loadCached: vi.fn().mockResolvedValue([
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
      }
    ]),
    refresh: vi.fn().mockResolvedValue({
      state: "idle",
      targets: [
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
        }
      ]
    })
  };

  render(
    <ControllerHarness
      database={database}
      assignmentDirectoryRepository={repository}
      syncWorkspace={vi.fn().mockResolvedValue(await settleSync(database, "ws-desktop:1"))}
    />
  );

  await screen.findByText("Mina");
  fireEvent.click(screen.getByRole("button", { name: "AssignMina" }));

  await waitFor(async () => {
    const [task] = await database.listTasks("ws-desktop");
    expect(task?.assigneeId).toBe("user-2");
    expect(task?.assigneeName).toBe("Mina");
  });
});
```

- [ ] **Step 2: Run the controller tests to verify they fail**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/state/useWorkbenchController.test.tsx
```

Expected: `FAIL` because the controller does not know about assignment directory state or assignment actions yet.

- [ ] **Step 3: Implement controller directory state and assignment actions**

```ts
// apps/desktop/src/state/useWorkbenchController.ts
import type { AssignmentTarget, TaskRecord } from "@tasklist/core";
import type { DesktopDatabase, PersistedSyncState, PersistedTaskRecord } from "../lib/database";

export function useWorkbenchController(deps: {
  workspaceId: string;
  workspaceName: string;
  database: DesktopDatabase;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: PersistedTaskRecord[];
    syncState: PersistedSyncState;
  }>;
  assignmentDirectoryRepository: {
    loadCached(workspaceId: string): Promise<AssignmentTarget[]>;
    refresh(workspaceId: string): Promise<{
      state: "idle" | "stale";
      targets: AssignmentTarget[];
    }>;
  };
  now: () => string;
}) {
  const [assignmentTargets, setAssignmentTargets] = useState<AssignmentTarget[]>([]);
  const [assignmentDirectoryState, setAssignmentDirectoryState] = useState<
    "idle" | "loading" | "stale"
  >("loading");

  async function updateTaskAssignee(
    taskId: string,
    assignee: { assigneeId: string | null; assigneeName: string | null }
  ) {
    const currentTask = tasksRef.current.find((task) => task.id === taskId);

    if (!currentTask) {
      return;
    }

    const updatedTask: PersistedTaskRecord = {
      ...currentTask,
      assigneeId: assignee.assigneeId,
      assigneeName: assignee.assigneeName,
      dirty: true,
      updatedAt: deps.now()
    };

    setTasks((currentTasks) =>
      currentTasks.map((task) => (task.id === taskId ? updatedTask : task))
    );

    await deps.database.upsertTask(updatedTask, {
      dirty: true,
      lastSyncedAt: updatedTask.lastSyncedAt
    });
    await runSync();
  }

  // during hydration
  const cachedTargets = await deps.assignmentDirectoryRepository.loadCached(deps.workspaceId);
  setAssignmentTargets(cachedTargets);
  setAssignmentDirectoryState("loading");

  const refreshed = await deps.assignmentDirectoryRepository.refresh(deps.workspaceId);
  setAssignmentTargets(refreshed.targets);
  setAssignmentDirectoryState(refreshed.state);

  return {
    state: {
      // existing state...
      assignmentTargets,
      assignmentDirectoryState
    },
    actions: {
      // existing actions...
      refreshAssignmentDirectory: async () => {
        setAssignmentDirectoryState("loading");
        const refreshed = await deps.assignmentDirectoryRepository.refresh(deps.workspaceId);
        setAssignmentTargets(refreshed.targets);
        setAssignmentDirectoryState(refreshed.state);
      },
      assignTask: async (taskId: string, target: AssignmentTarget) => {
        await updateTaskAssignee(taskId, {
          assigneeId: target.id,
          assigneeName: target.name
        });
      },
      clearTaskAssignee: async (taskId: string) => {
        await updateTaskAssignee(taskId, {
          assigneeId: null,
          assigneeName: null
        });
      }
    }
  };
}
```

```ts
// apps/desktop/src/app/AppShell.tsx
const assignmentDirectoryBaseUrl =
  getDesktopSyncTransportMode() === "lan"
    ? getDesktopSyncBaseUrl("VITE_DESKTOP_LAN_BASE_URL", "http://127.0.0.1:4010")
    : getDesktopSyncBaseUrl("VITE_DESKTOP_CLOUD_BASE_URL", "http://localhost:3000");

const assignmentDirectoryClient = createAssignmentDirectoryClient({
  baseUrl: assignmentDirectoryBaseUrl,
  source: getDesktopSyncTransportMode() === "lan" ? "lan" : "cloud"
});

const assignmentDirectoryRepository = createAssignmentDirectoryRepository({
  database,
  fetchTargets: (workspaceId) => assignmentDirectoryClient.fetchTargets(workspaceId)
});

const controller = useWorkbenchController({
  workspaceId: "ws-desktop",
  workspaceName: "设计实验室",
  database,
  syncWorkspace: (workspaceId) => syncEngine.syncWorkspace(workspaceId),
  assignmentDirectoryRepository,
  now: () => new Date().toISOString()
});
```

- [ ] **Step 4: Run the controller tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/state/useWorkbenchController.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the controller wiring**

```bash
git add apps/desktop/src/app/AppShell.tsx apps/desktop/src/state/useWorkbenchController.ts apps/desktop/src/state/useWorkbenchController.test.tsx
git commit -m "feat: wire desktop assignment directory state"
```

### Task 4: Add The Desktop Assignment Popover And Wire The Task Row Action

**Files:**
- Create: `apps/desktop/src/components/AssignmentPopover.tsx`
- Create: `apps/desktop/src/components/AssignmentPopover.test.tsx`
- Modify: `apps/desktop/src/components/TaskActionStrip.tsx`
- Modify: `apps/desktop/src/components/TaskRow.tsx`
- Modify: `apps/desktop/src/components/TaskList.tsx`
- Modify: `apps/desktop/src/components/TaskList.test.tsx`
- Modify: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Modify: `apps/desktop/src/styles/workbench.css`

- [ ] **Step 1: Write the failing UI tests**

```tsx
// apps/desktop/src/components/AssignmentPopover.test.tsx
it("renders current account, clear action, and cached assignment targets", () => {
  render(
    <AssignmentPopover
      open
      currentAssigneeId="user-2"
      directoryState="stale"
      targets={[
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
        }
      ]}
      onAssign={() => {}}
      onClear={() => {}}
      onClose={() => {}}
    />
  );

  expect(screen.getByText("当前账号")).toBeInTheDocument();
  expect(screen.getByText("取消分配")).toBeInTheDocument();
  expect(screen.getByText("Mina")).toBeInTheDocument();
  expect(screen.getByText("目录离线，显示上次缓存")).toBeInTheDocument();
});
```

```tsx
// apps/desktop/src/app/WorkbenchInteractions.test.tsx
it("opens the assignment popover and updates the row after selecting a target", async () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "分配任务" }));

  expect(await screen.findByText("取消分配")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "分配给 Mina" }));

  expect(await screen.findByText("Mina")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the UI tests to verify they fail**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/components/AssignmentPopover.test.tsx src/app/WorkbenchInteractions.test.tsx src/components/TaskList.test.tsx
```

Expected: `FAIL` because the popover does not exist and the action button still has no assignment behavior.

- [ ] **Step 3: Implement the popover and task-row wiring**

```tsx
// apps/desktop/src/components/AssignmentPopover.tsx
import type { AssignmentTarget } from "@tasklist/core";

export function AssignmentPopover(props: {
  open: boolean;
  directoryState: "idle" | "loading" | "stale";
  currentAssigneeId: string | null;
  targets: AssignmentTarget[];
  onAssign: (target: AssignmentTarget) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  if (!props.open) {
    return null;
  }

  return (
    <section className="assignment-popover" aria-label="分配菜单">
      {props.directoryState === "stale" ? (
        <p className="assignment-popover__hint">目录离线，显示上次缓存</p>
      ) : null}
      <button type="button" onClick={() => props.onClear()}>
        取消分配
      </button>
      {props.targets.map((target) => (
        <button
          key={target.id}
          type="button"
          className={
            target.id === props.currentAssigneeId
              ? "assignment-popover__item assignment-popover__item--active"
              : "assignment-popover__item"
          }
          aria-label={`分配给 ${target.name}`}
          onClick={() => props.onAssign(target)}
        >
          <span>{target.name}</span>
          <span>{target.online ? "在线" : "离线"}</span>
        </button>
      ))}
    </section>
  );
}
```

```tsx
// apps/desktop/src/components/TaskActionStrip.tsx
interface TaskActionStripProps {
  onOpenDrawer: () => void;
  onOpenAssignment: () => void;
}

export function TaskActionStrip({ onOpenDrawer, onOpenAssignment }: TaskActionStripProps) {
  return (
    <div className="task-action-strip">
      <button type="button" aria-label="置顶任务" className="task-action-strip__button">
        置顶
      </button>
      <button
        type="button"
        aria-label="分配任务"
        className="task-action-strip__button"
        onClick={onOpenAssignment}
      >
        分配
      </button>
      {/* existing buttons */}
    </div>
  );
}
```

```tsx
// apps/desktop/src/components/TaskRow.tsx
export function TaskRow({
  isSelected,
  task,
  onOpenDrawer,
  onOpenAssignment,
  onSelect,
  onTitleChange
}: TaskRowProps) {
  // existing article...
  {isSelected ? (
    <TaskActionStrip
      onOpenDrawer={onOpenDrawer}
      onOpenAssignment={() => onOpenAssignment(task.id)}
    />
  ) : null}
}
```

- [ ] **Step 4: Run the UI tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/components/AssignmentPopover.test.tsx src/app/WorkbenchInteractions.test.tsx src/components/TaskList.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the Desktop assignment UI**

```bash
git add apps/desktop/src/components/AssignmentPopover.tsx apps/desktop/src/components/AssignmentPopover.test.tsx apps/desktop/src/components/TaskActionStrip.tsx apps/desktop/src/components/TaskRow.tsx apps/desktop/src/components/TaskList.tsx apps/desktop/src/components/TaskList.test.tsx apps/desktop/src/app/WorkbenchInteractions.test.tsx apps/desktop/src/styles/workbench.css
git commit -m "feat: add desktop assignment popover"
```

### Task 5: Verify The Desktop Assignment Directory Feature End-To-End

**Files:**
- No new code files expected
- May touch the files above if validation exposes a mismatch

- [ ] **Step 1: Run the focused Desktop assignment test set**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- src/lib/database.test.ts src/lib/assignmentDirectoryClient.test.ts src/lib/assignmentDirectoryRepository.test.ts src/state/useWorkbenchController.test.tsx src/components/AssignmentPopover.test.tsx src/app/WorkbenchInteractions.test.tsx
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

- [ ] **Step 4: Check final worktree state**

Run:

```bash
git status --short
```

Expected: only the pre-existing untracked docs and `taskList_PRD.md` remain, plus any files intentionally changed by this feature before the final commit.

- [ ] **Step 5: Commit any final fixes required by verification**

```bash
git add packages/core/src/index.ts services/cloud/src/index.ts services/cloud/test/routes.test.ts apps/desktop/src/lib/database.ts apps/desktop/src/lib/database.test.ts apps/desktop/src/lib/assignmentDirectoryClient.ts apps/desktop/src/lib/assignmentDirectoryClient.test.ts apps/desktop/src/lib/assignmentDirectoryRepository.ts apps/desktop/src/lib/assignmentDirectoryRepository.test.ts apps/desktop/src/app/AppShell.tsx apps/desktop/src/state/useWorkbenchController.ts apps/desktop/src/state/useWorkbenchController.test.tsx apps/desktop/src/components/AssignmentPopover.tsx apps/desktop/src/components/AssignmentPopover.test.tsx apps/desktop/src/components/TaskActionStrip.tsx apps/desktop/src/components/TaskRow.tsx apps/desktop/src/components/TaskList.tsx apps/desktop/src/components/TaskList.test.tsx apps/desktop/src/app/WorkbenchInteractions.test.tsx apps/desktop/src/styles/workbench.css
git commit -m "feat: add desktop assignment directory"
```

If verification does not require more changes, stop after the prior task commits and do not create an empty commit.
