# Workbench UI Admin Awareness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the approved workbench UI/admin-awareness design: Web gets a details-first three-column layout with adaptive task rows, Desktop opens as a light small-window tool, and Web shows first-phase admin permission awareness.

**Architecture:** Keep the change aligned with the current React/Vite monorepo. Web layout and permission awareness stay in `apps/web`; Desktop window and narrow UI live in `apps/desktop`; shared role vocabulary lives in `packages/core`; the cloud service seeds a lightweight workspace role endpoint for the Web controller.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, Tauri v2, Fastify, pnpm workspace packages.

---

## Spec Reference

Approved design spec: `docs/superpowers/specs/2026-05-17-workbench-ui-admin-awareness-design.md`

## File Structure

- Modify `packages/core/src/index.ts`: add `WorkspaceRole` constants/types and a small label helper used by Web UI.
- Modify `services/cloud/src/index.ts`: add an in-memory workspace role store and `GET /api/v1/workspace-role/:workspaceId`.
- Modify `services/cloud/test/routes.test.ts`: cover admin/member/unknown role responses.
- Create `apps/web/src/lib/workspaceRoleClient.ts`: fetch and validate the current workspace role.
- Create `apps/web/src/lib/workspaceRoleClient.test.ts`: unit tests for role fetching and fallback validation.
- Modify `apps/web/src/state/useWebWorkbenchController.ts`: load current role and expose role state to components.
- Modify `apps/web/src/state/useWebWorkbenchController.test.tsx`: verify admin/member/unknown state.
- Modify `apps/web/src/components/WorkbenchTopbar.tsx`: make the topbar compact and add role/admin entry props.
- Modify `apps/web/src/app/WebWorkbench.tsx`: pass role/admin state to topbar.
- Modify `apps/web/src/components/TaskRow.tsx`: make list rows content-adaptive and move the long quick action into compact affordances.
- Modify `apps/web/src/styles/tokens.css`: adjust Web tokens toward a cleaner light tool palette.
- Modify `apps/web/src/styles/workbench.css`: implement details-first column sizing, compact topbar, adaptive rows, and admin role styles.
- Modify `apps/web/src/app/WebWorkbench.test.tsx`: assert role UI and structural regions.
- Modify `apps/web/src/app/WebWorkbenchInteractions.test.tsx`: assert long task titles remain readable in row/detail flows.
- Modify `apps/desktop/src-tauri/tauri.conf.json`: set small default window and width constraints.
- Modify `apps/desktop/src/styles/tokens.css`: convert Desktop tokens from dark industrial to light low-contrast tool palette.
- Modify `apps/desktop/src/styles/workbench.css`: make Desktop work in 300-500px width with no overlapping controls.
- Modify `apps/desktop/src/components/TaskRow.tsx`: keep Desktop rows readable in narrow width.
- Modify `apps/desktop/src/components/TaskList.test.tsx`: cover long title wrapping/narrow-row structure.

---

### Task 1: Shared Workspace Role Type and Cloud Endpoint

**Files:**
- Modify: `packages/core/src/index.ts`
- Modify: `services/cloud/src/index.ts`
- Modify: `services/cloud/test/routes.test.ts`

- [ ] **Step 1: Write failing cloud route tests**

Add these tests to `services/cloud/test/routes.test.ts` after the assignment target tests:

```ts
it("returns the current workspace role for ws-1", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/v1/workspace-role/ws-1"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    workspaceId: "ws-1",
    role: "admin"
  });
});

it("returns member role for the seeded desktop workspace", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/v1/workspace-role/ws-desktop"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    workspaceId: "ws-desktop",
    role: "member"
  });
});

it("falls back to member role for unknown workspaces", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/v1/workspace-role/ws-unknown"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    workspaceId: "ws-unknown",
    role: "member"
  });
});
```

- [ ] **Step 2: Run route tests and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/cloud test -- --run test/routes.test.ts
```

Expected: FAIL because `/api/v1/workspace-role/:workspaceId` does not exist.

- [ ] **Step 3: Add shared role type**

In `packages/core/src/index.ts`, add this after assignment target source types:

```ts
export const WORKSPACE_ROLES = ["admin", "member", "viewer"] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const workspaceRoleLabels: Record<WorkspaceRole, string> = {
  admin: "管理员",
  member: "成员",
  viewer: "只读"
};

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && WORKSPACE_ROLES.includes(value as WorkspaceRole);
}
```

- [ ] **Step 4: Implement cloud role endpoint**

In `services/cloud/src/index.ts`, update the import:

```ts
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type AssignmentTarget,
  type TaskRecord,
  type WorkspaceRole
} from "@tasklist/core";
```

Add the role store near the other store types:

```ts
type WorkspaceRoleStore = Map<string, WorkspaceRole>;
```

Inside `buildServer`, after `assignmentTargets`, add:

```ts
  const workspaceRoles: WorkspaceRoleStore = new Map([
    ["ws-1", "admin"],
    ["ws-web", "admin"],
    ["ws-desktop", "member"]
  ]);
```

Add this route before sync routes:

```ts
  app.get<{ Params: { workspaceId: string } }>(
    "/api/v1/workspace-role/:workspaceId",
    async (request) => {
      return {
        workspaceId: request.params.workspaceId,
        role: workspaceRoles.get(request.params.workspaceId) ?? "member"
      };
    }
  );
```

- [ ] **Step 5: Run route tests and typecheck**

Run:

```bash
corepack pnpm --filter @tasklist/cloud test -- --run test/routes.test.ts
corepack pnpm --filter @tasklist/core build
```

Expected: PASS.

- [ ] **Step 6: Commit Task 1**

```bash
git add packages/core/src/index.ts services/cloud/src/index.ts services/cloud/test/routes.test.ts
git commit -m "feat: expose workspace role awareness"
```

---

### Task 2: Web Role Client and Controller State

**Files:**
- Create: `apps/web/src/lib/workspaceRoleClient.ts`
- Create: `apps/web/src/lib/workspaceRoleClient.test.ts`
- Modify: `apps/web/src/state/useWebWorkbenchController.ts`
- Modify: `apps/web/src/state/useWebWorkbenchController.test.tsx`

- [ ] **Step 1: Write failing role client tests**

Create `apps/web/src/lib/workspaceRoleClient.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWorkspaceRole } from "./workspaceRoleClient";

describe("fetchWorkspaceRole", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches the current workspace role from the cloud service", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", role: "admin" })
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchWorkspaceRole("http://localhost:3000", "ws-web")).resolves.toEqual({
      workspaceId: "ws-web",
      role: "admin"
    });
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/v1/workspace-role/ws-web");
  });

  it("rejects invalid roles instead of trusting malformed responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ workspaceId: "ws-web", role: "owner" })
      })
    );

    await expect(fetchWorkspaceRole("http://localhost:3000", "ws-web")).rejects.toThrow(
      "Invalid workspace role response"
    );
  });

  it("throws a helpful error when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503
      })
    );

    await expect(fetchWorkspaceRole(undefined, "ws-web")).rejects.toThrow(
      "Workspace role request failed: 503"
    );
  });
});
```

- [ ] **Step 2: Run role client tests and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/lib/workspaceRoleClient.test.ts
```

Expected: FAIL because `workspaceRoleClient.ts` does not exist.

- [ ] **Step 3: Implement the role client**

Create `apps/web/src/lib/workspaceRoleClient.ts`:

```ts
import { isWorkspaceRole, type WorkspaceRole } from "@tasklist/core";

const DEFAULT_CLOUD_BASE_URL = import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:3000";

export interface WorkspaceRoleResponse {
  workspaceId: string;
  role: WorkspaceRole;
}

export async function fetchWorkspaceRole(
  baseUrl = DEFAULT_CLOUD_BASE_URL,
  workspaceId: string
): Promise<WorkspaceRoleResponse> {
  const response = await fetch(`${baseUrl}/api/v1/workspace-role/${workspaceId}`);

  if (!response.ok) {
    throw new Error(`Workspace role request failed: ${response.status}`);
  }

  const payload = (await response.json()) as {
    workspaceId?: unknown;
    role?: unknown;
  };

  if (payload.workspaceId !== workspaceId || !isWorkspaceRole(payload.role)) {
    throw new Error("Invalid workspace role response");
  }

  return {
    workspaceId,
    role: payload.role
  };
}
```

- [ ] **Step 4: Write failing controller role test**

In `apps/web/src/state/useWebWorkbenchController.test.tsx`, add a hoisted mock entry:

```ts
const {
  fetchWorkspaceSnapshotMock,
  pushTaskUpsertMock,
  pushTaskDeleteMock,
  fetchAssignmentTargetsMock,
  fetchWorkspaceRoleMock
} = vi.hoisted(() => ({
  fetchWorkspaceSnapshotMock: vi.fn(),
  pushTaskUpsertMock: vi.fn(),
  pushTaskDeleteMock: vi.fn(),
  fetchAssignmentTargetsMock: vi.fn(),
  fetchWorkspaceRoleMock: vi.fn()
}));
```

Add the mock:

```ts
vi.mock("../lib/workspaceRoleClient", () => ({
  fetchWorkspaceRole: fetchWorkspaceRoleMock
}));
```

In `ControllerHarness`, render these spans:

```tsx
<span>{controller.workspaceRoleState}</span>
<span>{controller.currentWorkspaceRole ?? "no-workspace-role"}</span>
<span>{controller.canManageWorkspace ? "can-manage-workspace" : "cannot-manage-workspace"}</span>
```

In `beforeEach`, reset and seed:

```ts
fetchWorkspaceRoleMock.mockReset();
fetchWorkspaceRoleMock.mockResolvedValue({
  workspaceId: "ws-web",
  role: "admin"
});
```

Add this test:

```ts
it("loads workspace role awareness on boot", async () => {
  render(<ControllerHarness />);

  await waitFor(() => {
    expect(screen.getByText("role-ready")).toBeInTheDocument();
  });

  expect(fetchWorkspaceRoleMock).toHaveBeenCalledWith(undefined, "ws-web");
  expect(screen.getByText("admin")).toBeInTheDocument();
  expect(screen.getByText("can-manage-workspace")).toBeInTheDocument();
});
```

Add this error-state test:

```ts
it("keeps management disabled when workspace role cannot be loaded", async () => {
  fetchWorkspaceRoleMock.mockRejectedValue(new Error("role offline"));

  render(<ControllerHarness />);

  await waitFor(() => {
    expect(screen.getByText("role-error")).toBeInTheDocument();
  });

  expect(screen.getByText("no-workspace-role")).toBeInTheDocument();
  expect(screen.getByText("cannot-manage-workspace")).toBeInTheDocument();
});
```

- [ ] **Step 5: Run controller tests and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/state/useWebWorkbenchController.test.tsx
```

Expected: FAIL because the controller does not expose role fields.

- [ ] **Step 6: Implement controller role state**

In `apps/web/src/state/useWebWorkbenchController.ts`, update imports:

```ts
import type {
  AssignmentTarget,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  WorkspaceRole
} from "@tasklist/core";
import { fetchWorkspaceRole } from "../lib/workspaceRoleClient";
```

Add:

```ts
export type WorkspaceRoleState = "role-loading" | "role-ready" | "role-error";
```

Inside the hook, add state:

```ts
const [currentWorkspaceRole, setCurrentWorkspaceRole] = useState<WorkspaceRole | null>(null);
const [workspaceRoleState, setWorkspaceRoleState] =
  useState<WorkspaceRoleState>("role-loading");
```

Inside the boot `useEffect`, add a loader:

```ts
async function loadWorkspaceRole() {
  setWorkspaceRoleState("role-loading");

  try {
    const response = await fetchWorkspaceRole(undefined, DEFAULT_WORKSPACE_ID);

    if (cancelled) {
      return;
    }

    setCurrentWorkspaceRole(response.role);
    setWorkspaceRoleState("role-ready");
  } catch {
    if (cancelled) {
      return;
    }

    setCurrentWorkspaceRole(null);
    setWorkspaceRoleState("role-error");
  }
}
```

Change the boot call to:

```ts
void Promise.all([loadSnapshot(), loadAssignmentDirectoryOnBoot(), loadWorkspaceRole()]);
```

Return these fields from the hook:

```ts
currentWorkspaceRole,
workspaceRoleState,
canManageWorkspace: currentWorkspaceRole === "admin",
```

- [ ] **Step 7: Run Web role tests**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/lib/workspaceRoleClient.test.ts src/state/useWebWorkbenchController.test.tsx
```

Expected: PASS.

- [ ] **Step 8: Commit Task 2**

```bash
git add apps/web/src/lib/workspaceRoleClient.ts apps/web/src/lib/workspaceRoleClient.test.ts apps/web/src/state/useWebWorkbenchController.ts apps/web/src/state/useWebWorkbenchController.test.tsx
git commit -m "feat: load web workspace role state"
```

---

### Task 3: Web Admin-Aware Compact Topbar

**Files:**
- Modify: `apps/web/src/components/WorkbenchTopbar.tsx`
- Modify: `apps/web/src/app/WebWorkbench.tsx`
- Modify: `apps/web/src/app/WebWorkbench.test.tsx`
- Modify: `apps/web/src/styles/workbench.css`

- [ ] **Step 1: Write failing Web topbar tests**

In `apps/web/src/app/WebWorkbench.test.tsx`, update each `fetchMock` setup so the third boot call returns role data:

```ts
.mockResolvedValueOnce({
  ok: true,
  json: async () => ({
    workspaceId: "ws-web",
    role: "admin"
  })
});
```

Add this test:

```ts
it("shows admin role awareness and the management entry in the compact topbar", async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", cursor: "cursor-1", tasks: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", targets: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", role: "admin" })
    });

  render(<WebWorkbench />);

  const banner = screen.getByRole("banner", { name: "浏览器任务工作台" });

  await waitFor(() => {
    expect(within(banner).getByText("管理员")).toBeInTheDocument();
  });

  expect(
    within(banner).getByRole("button", { name: "工作区管理" })
  ).toBeEnabled();
});
```

Add this member test:

```ts
it("disables workspace management for member role", async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", cursor: "cursor-1", tasks: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", targets: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", role: "member" })
    });

  render(<WebWorkbench />);

  const banner = screen.getByRole("banner", { name: "浏览器任务工作台" });

  await waitFor(() => {
    expect(within(banner).getByText("成员")).toBeInTheDocument();
  });

  expect(
    within(banner).getByRole("button", { name: "工作区管理，需要管理员权限" })
  ).toBeDisabled();
});
```

- [ ] **Step 2: Run Web workbench tests and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
```

Expected: FAIL because topbar role UI does not exist and existing mocks may not include role fetch yet.

- [ ] **Step 3: Implement topbar props and UI**

Update `apps/web/src/components/WorkbenchTopbar.tsx` imports:

```ts
import { workspaceRoleLabels, type WorkspaceRole } from "@tasklist/core";
```

Add props:

```ts
  currentWorkspaceRole: WorkspaceRole | null;
  workspaceRoleState: "role-loading" | "role-ready" | "role-error";
  canManageWorkspace: boolean;
```

Render compact role/admin actions inside `.topbar__actions` before new task:

```tsx
<span className={`topbar__role topbar__role--${workspaceRoleState}`}>
  {workspaceRoleState === "role-loading"
    ? "权限加载中"
    : currentWorkspaceRole
      ? workspaceRoleLabels[currentWorkspaceRole]
      : "权限未知"}
</span>
<button
  type="button"
  className="topbar__action topbar__action--management"
  disabled={!canManageWorkspace}
  aria-label={
    canManageWorkspace ? "工作区管理" : "工作区管理，需要管理员权限"
  }
>
  工作区管理
</button>
```

Keep the existing `新建任务` button and sync indicator.

- [ ] **Step 4: Pass role state from WebWorkbench**

In `apps/web/src/app/WebWorkbench.tsx`, pass:

```tsx
currentWorkspaceRole={controller.currentWorkspaceRole}
workspaceRoleState={controller.workspaceRoleState}
canManageWorkspace={controller.canManageWorkspace}
```

- [ ] **Step 5: Add compact topbar styles**

In `apps/web/src/styles/workbench.css`, adjust `.topbar` and role styles:

```css
.topbar {
  padding: 14px 18px;
  border-radius: var(--wb-radius-lg);
  background: var(--wb-surface);
  align-items: center;
}

.topbar__intro {
  gap: 4px;
}

.topbar__summary {
  display: none;
}

.topbar__role {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 0.75rem;
  border: 1px solid var(--wb-line);
  border-radius: var(--wb-radius-pill);
  background: var(--wb-surface-strong);
  color: var(--wb-muted);
  font-size: 0.86rem;
}

.topbar__role--role-ready {
  color: var(--wb-text);
}

.topbar__role--role-error {
  color: var(--wb-alert);
}

.topbar__action--management:disabled {
  opacity: 0.48;
  cursor: default;
}
```

If `--wb-radius-pill` does not exist yet, add it to `apps/web/src/styles/tokens.css` in Task 4 or use `999px` here.

- [ ] **Step 6: Run Web workbench tests**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit Task 3**

```bash
git add apps/web/src/components/WorkbenchTopbar.tsx apps/web/src/app/WebWorkbench.tsx apps/web/src/app/WebWorkbench.test.tsx apps/web/src/styles/workbench.css
git commit -m "feat: show web workspace role awareness"
```

---

### Task 4: Web Details-First Layout and Adaptive Rows

**Files:**
- Modify: `apps/web/src/styles/tokens.css`
- Modify: `apps/web/src/styles/workbench.css`
- Modify: `apps/web/src/components/TaskRow.tsx`
- Modify: `apps/web/src/app/WebWorkbenchInteractions.test.tsx`

- [ ] **Step 1: Write failing long-title row test**

In `apps/web/src/app/WebWorkbenchInteractions.test.tsx`, add role response to existing fetch mocks and add this test:

```ts
it("renders long task titles as readable adaptive rows", async () => {
  const longTitle =
    "这是一条很长的任务标题，用来验证 Web 任务列表 item 会根据内容自然增高，而不是把标题挤压成固定高度";

  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        cursor: "cursor-long",
        tasks: [
          {
            id: "task-long",
            workspaceId: "ws-web",
            title: longTitle,
            priority: "A",
            status: "doing",
            pinned: false,
            sortIndex: 10,
            assigneeId: null,
            assigneeName: null,
            versionId: null,
            versionName: null,
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-17T08:00:00.000Z"
          }
        ]
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", targets: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workspaceId: "ws-web", role: "admin" })
    });

  render(<WebWorkbench />);

  await waitFor(() => {
    expect(getTaskSelectButton("task-long")).toBeInTheDocument();
  });

  const row = getTaskRow("task-long");
  expect(within(row).getByText(longTitle)).toHaveClass("task-row__title");
  expect(row).toHaveClass("task-row--adaptive");
});
```

- [ ] **Step 2: Run interaction test and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/app/WebWorkbenchInteractions.test.tsx
```

Expected: FAIL because `task-row--adaptive` and text-based title rendering do not exist yet.

- [ ] **Step 3: Make TaskRow title text adaptive**

In `apps/web/src/components/TaskRow.tsx`, add `task-row--adaptive` to the row class:

```tsx
className={`task-row task-row--adaptive ${isSelected ? "task-row--selected" : ""}`}
```

Change the title from plain text span if needed so it stays:

```tsx
<span className="task-row__title">{task.title}</span>
```

Keep the `.task-row__select` button as the accessible click target.

Shorten the quick action label:

```tsx
<button
  type="button"
  className="task-row__quick-action"
  aria-label={`${task.title}：分配给当前账号`}
  disabled={currentUserAssignmentDisabled}
  onClick={(event) => {
    event.stopPropagation();
    onAssignToCurrentUser(task.id);
  }}
>
  分配给我
</button>
```

- [ ] **Step 4: Update Web tokens**

In `apps/web/src/styles/tokens.css`, replace the current tokens with a cleaner light palette:

```css
:root {
  color-scheme: light;
  --wb-bg: #eef2ef;
  --wb-bg-strong: #e1e8e4;
  --wb-surface: rgba(252, 253, 251, 0.94);
  --wb-surface-strong: rgba(244, 248, 246, 0.98);
  --wb-surface-ink: rgba(39, 56, 51, 0.06);
  --wb-line: rgba(54, 75, 69, 0.16);
  --wb-line-strong: rgba(54, 75, 69, 0.28);
  --wb-text: #22302c;
  --wb-muted: #60706a;
  --wb-accent: #416b67;
  --wb-accent-soft: rgba(65, 107, 103, 0.12);
  --wb-alert: #9a513d;
  --wb-shadow: 0 18px 42px rgba(33, 48, 44, 0.1);
  --wb-shadow-soft: 0 8px 22px rgba(33, 48, 44, 0.07);
  --wb-radius-xl: 18px;
  --wb-radius-lg: 14px;
  --wb-radius-md: 10px;
  --wb-radius-sm: 8px;
  --wb-radius-pill: 999px;
}
```

- [ ] **Step 5: Implement details-first layout CSS**

In `apps/web/src/styles/workbench.css`, update the workbench grid:

```css
.app-shell {
  min-height: 100vh;
  padding: 18px;
  gap: 14px;
}

.workbench {
  grid-template-columns: minmax(200px, 240px) minmax(360px, 1fr) minmax(420px, 520px);
  gap: 14px;
}

.workbench__sidebar,
.workbench__main {
  border-radius: var(--wb-radius-lg);
}

.workbench__sidebar--left,
.workbench__sidebar--right {
  transform: none;
}
```

Update row styles:

```css
.task-row {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  padding: 12px;
}

.task-row__main {
  gap: 8px;
}

.task-row__title {
  font-family: inherit;
  font-size: 1rem;
  line-height: 1.45;
  white-space: normal;
  overflow-wrap: anywhere;
}

.task-row__quick-action {
  min-height: 34px;
  padding: 0.45rem 0.65rem;
}
```

Add responsive behavior:

```css
@media (max-width: 1180px) {
  .workbench {
    grid-template-columns: minmax(180px, 220px) minmax(320px, 1fr) minmax(360px, 440px);
  }
}

@media (max-width: 960px) {
  .workbench {
    grid-template-columns: 1fr;
  }

  .workbench__sidebar,
  .workbench__main {
    min-height: auto;
  }
}
```

- [ ] **Step 6: Run Web interaction and full Web tests**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- --run src/app/WebWorkbenchInteractions.test.tsx src/app/WebWorkbench.test.tsx
corepack pnpm --filter @tasklist/web test
```

Expected: PASS.

- [ ] **Step 7: Commit Task 4**

```bash
git add apps/web/src/styles/tokens.css apps/web/src/styles/workbench.css apps/web/src/components/TaskRow.tsx apps/web/src/app/WebWorkbenchInteractions.test.tsx
git commit -m "feat: refine web workbench layout"
```

---

### Task 5: Desktop Small Window Configuration and Light Tokens

**Files:**
- Modify: `apps/desktop/src-tauri/tauri.conf.json`
- Modify: `apps/desktop/src/styles/tokens.css`
- Modify: `apps/desktop/src/styles/workbench.css`
- Modify: `apps/desktop/src/components/TaskRow.tsx`
- Modify: `apps/desktop/src/components/TaskList.test.tsx`

- [ ] **Step 1: Write failing Desktop row structure test**

In `apps/desktop/src/components/TaskList.test.tsx`, add:

```ts
it("keeps long titles readable in the small-window row layout", () => {
  const longTitle =
    "这是一条很长的桌面端任务标题，用来验证小窗模式下任务行可以换行显示，不会依赖全屏宽度";

  render(
    <TaskList
      selectedTaskId="task-long"
      tasks={[
        {
          ...tasks[0],
          id: "task-long",
          title: longTitle
        }
      ]}
      onOpenDrawer={() => {}}
      onSelect={() => {}}
      onTitleChange={() => {}}
      assignmentTargets={assignmentTargets}
      assignmentDirectoryState="idle"
      onAssignTask={() => {}}
      onClearTaskAssignee={() => {}}
    />
  );

  const input = screen.getByDisplayValue(longTitle);
  const row = input.closest("article");

  expect(row).not.toBeNull();
  expect(row).toHaveClass("task-row--compact");
  expect(input).toHaveClass("task-row__title");
});
```

- [ ] **Step 2: Run Desktop component test and verify failure**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/components/TaskList.test.tsx
```

Expected: FAIL because `task-row--compact` does not exist.

- [ ] **Step 3: Update Tauri small-window config**

In `apps/desktop/src-tauri/tauri.conf.json`, change the main window entry to:

```json
{
  "label": "main",
  "title": "TaskList Desktop",
  "width": 400,
  "height": 720,
  "minWidth": 300,
  "minHeight": 520,
  "maxWidth": 500
}
```

- [ ] **Step 4: Add compact row class**

In `apps/desktop/src/components/TaskRow.tsx`, change the article class:

```tsx
className={`task-row task-row--compact${isSelected ? " task-row--selected" : ""}`}
```

- [ ] **Step 5: Replace Desktop tokens with light palette**

In `apps/desktop/src/styles/tokens.css`, replace the current tokens:

```css
:root {
  color-scheme: light;
  --dt-bg-canvas: #eaf0ec;
  --dt-bg-panel: #fbfdfb;
  --dt-bg-panel-strong: #f2f7f4;
  --dt-border-strong: #bccbc5;
  --dt-border-soft: #d8e2de;
  --dt-text-main: #1f2d29;
  --dt-text-soft: #63736d;
  --dt-accent: #426f6a;
  --dt-accent-success: #438767;
  --dt-accent-warning: #b07a2f;
  --dt-accent-danger: #b45a4d;
  --dt-shadow-panel: 0 10px 26px rgba(31, 45, 41, 0.08);
}
```

- [ ] **Step 6: Make Desktop CSS narrow-first**

In `apps/desktop/src/styles/workbench.css`, update core layout:

```css
.workbench {
  min-height: 100vh;
  padding: 12px;
  background: var(--dt-bg-canvas);
}

.workbench__topbar {
  grid-template-columns: 1fr;
  gap: 8px;
}

.workbench__body {
  grid-template-columns: 1fr;
  gap: 12px;
}

.toolbar-filters {
  grid-template-columns: 1fr;
}

.task-row {
  grid-template-columns: 8px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: start;
  border-radius: 10px;
}

.task-row__title {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.4;
}

.task-row__status,
.task-row__assignee,
.task-row__attachments,
.task-row__version {
  display: none;
}

.task-row__alert {
  justify-self: end;
}
```

Add this action strip rule to keep selected task actions inside the compact row:

```css
.task-action-strip {
  grid-column: 2 / -1;
  justify-self: stretch;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
```

- [ ] **Step 7: Run Desktop tests**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- --run src/components/TaskList.test.tsx src/app/WorkbenchInteractions.test.tsx
corepack pnpm --filter @tasklist/desktop test
```

Expected: PASS.

- [ ] **Step 8: Commit Task 5**

```bash
git add apps/desktop/src-tauri/tauri.conf.json apps/desktop/src/styles/tokens.css apps/desktop/src/styles/workbench.css apps/desktop/src/components/TaskRow.tsx apps/desktop/src/components/TaskList.test.tsx
git commit -m "feat: make desktop workbench small window"
```

---

### Task 6: Browser Visual Verification

**Files:**
- No product files should be changed unless verification finds a defect.

- [ ] **Step 1: Start Cloud and Web dev servers**

Run Cloud:

```bash
corepack pnpm dev:cloud
```

Run Web in another terminal:

```bash
corepack pnpm dev:web
```

Expected:

- Cloud listens on `http://localhost:3000`.
- Web listens on a Vite URL, usually `http://localhost:5173/`.

- [ ] **Step 2: Open Web in the Browser plugin**

Open the Web URL and verify:

- The topbar is compact.
- The role pill shows `管理员`.
- `工作区管理` is enabled for admin.
- The right detail column is visibly wider than before.
- Long task titles wrap without overlap.

- [ ] **Step 3: Check responsive Web widths**

Use browser viewport checks:

- Desktop wide: `1440x900`
- Medium: `1180x800`
- Narrow fallback: `900x800`

Expected:

- Wide and medium preserve the details-first intent.
- Narrow fallback does not overlap controls or text.

- [ ] **Step 4: Start Desktop dev app**

Run:

```bash
corepack pnpm dev:desktop
```

Expected:

- Tauri opens around `400x720`.
- The window can shrink to about `300px` and does not expand past about `500px`.
- The UI is light, compact, readable, and no longer black full-screen.

- [ ] **Step 5: Commit any visual fixes**

If verification required CSS fixes:

```bash
git add apps/web apps/desktop
git commit -m "fix: polish workbench visual responsiveness"
```

If no fixes were needed, do not create an empty commit.

---

### Task 7: Final Verification

**Files:**
- No product files should be changed unless verification finds a defect.

- [ ] **Step 1: Run full test suite**

Run:

```bash
corepack pnpm -r test
```

Expected: PASS.

- [ ] **Step 2: Run full typecheck**

Run:

```bash
corepack pnpm -r typecheck
```

Expected: PASS.

- [ ] **Step 3: Run relevant builds**

Run:

```bash
corepack pnpm --filter @tasklist/web build
corepack pnpm --filter @tasklist/cloud build
corepack pnpm --filter @tasklist/desktop build
```

Expected: PASS.

- [ ] **Step 4: Review git diff**

Run:

```bash
git status --short
git diff --stat HEAD
```

Expected:

- Only files from this plan are modified.
- No `.superpowers/`, `node_modules`, build output, screenshots, or `.DS_Store` are staged.

- [ ] **Step 5: Final commit if needed**

If verification fixes were made:

```bash
git add apps/web apps/desktop packages/core services/cloud
git commit -m "fix: complete workbench ui verification"
```

If no verification fixes were made, do not create an empty commit.

---

## Self-Review

- Spec coverage: Web details-first layout is covered by Task 4; adaptive Web item height by Task 4; Desktop small light window by Task 5; Web admin permission awareness by Tasks 1-3; visual verification by Task 6.
- Scope check: The plan does not build member management, invitations, role editing, owner transfer, audit log, or workspace deletion.
- Type consistency: `WorkspaceRole`, `WorkspaceRoleState`, `currentWorkspaceRole`, and `canManageWorkspace` are introduced before use in UI tasks.
- Testing coverage: Each behavioral change has a targeted failing test before implementation, followed by package-level verification.
