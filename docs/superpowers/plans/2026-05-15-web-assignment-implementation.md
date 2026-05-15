# Web Assignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a real Cloud-backed assignment flow to the Web workbench with a right-panel assignment surface and a middle-column `分配给当前账号` shortcut.

**Architecture:** Keep Web assignment Cloud-only and reuse the existing optimistic `task -> Cloud upsert` write path. Add a small assignment directory client, extend the Web controller with assignment state/actions and rollback behavior, then wire a lightweight list shortcut plus a formal assignment section in the right detail panel.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, Fastify Cloud service, `@tasklist/core`, `@tasklist/sync`

---

## File Structure

**Create**

- `apps/web/src/lib/assignmentDirectoryClient.ts`
- `apps/web/src/lib/assignmentDirectoryClient.test.ts`
- `apps/web/src/state/useWebWorkbenchController.test.tsx`
- `apps/web/src/components/TaskDetailPanel.test.tsx`

**Modify**

- `apps/web/src/state/useWebWorkbenchController.ts`
- `apps/web/src/components/TaskRow.tsx`
- `apps/web/src/components/TaskList.tsx`
- `apps/web/src/components/TaskDetailPanel.tsx`
- `apps/web/src/app/WebWorkbench.tsx`
- `apps/web/src/app/WebWorkbench.test.tsx`
- `apps/web/src/app/WebWorkbenchInteractions.test.tsx`
- `apps/web/src/styles/workbench.css`

## Current Repo Reality

- `apps/web/src/lib/cloudApi.ts` already owns `fetchWorkspaceSnapshot()` and `pushTaskUpsert()`.
- `apps/web/src/state/useWebWorkbenchController.ts` already owns task loading, local browser filters, selection, and task creation, but it has no assignment-directory state.
- `apps/web/src/components/TaskRow.tsx` currently renders a single clickable button row with no quick actions.
- `apps/web/src/components/TaskDetailPanel.tsx` currently renders static assignment text only; there is no interactive assignment section.
- `apps/web/src/app/WebWorkbenchInteractions.test.tsx` already proves selection and task creation behavior through the full Web workbench.

## Scope For This Plan

This plan builds:

- a Web-only assignment directory client
- controller-owned assignment directory loading state
- optimistic `assignToCurrentUser`, `assignTask`, and `clearTaskAssignee` actions
- rollback when assignment upserts fail
- a list-level `分配给当前账号` shortcut
- a right-panel assignment section with loading / empty / error / retry states

This plan does not build:

- browser-side assignment cache
- offline Web assignment
- row-level assignment popovers
- assignee search
- avatar rendering

### Task 1: Add A Web Assignment Directory Client

**Files:**
- Create: `apps/web/src/lib/assignmentDirectoryClient.ts`
- Create: `apps/web/src/lib/assignmentDirectoryClient.test.ts`

- [ ] **Step 1: Write the failing client tests**

```ts
// apps/web/src/lib/assignmentDirectoryClient.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAssignmentTargets } from "./assignmentDirectoryClient";

describe("fetchAssignmentTargets", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests the Cloud assignment directory endpoint for the workspace", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        targets: []
      })
    });

    vi.stubGlobal("fetch", fetchMock);

    await fetchAssignmentTargets("https://cloud.example/base/", "ws-web");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://cloud.example/api/v1/assignment-targets/ws-web",
      expect.objectContaining({
        headers: {
          accept: "application/json"
        }
      })
    );
  });

  it("returns the shared assignment target shape", async () => {
    const responseBody = {
      workspaceId: "ws-web",
      targets: [
        {
          id: "me",
          workspaceId: "ws-web",
          name: "当前账号",
          kind: "self",
          source: "cloud",
          clientType: "desktop-app",
          online: true,
          lastSeenAt: "2026-05-15T08:00:00.000Z",
          isCurrent: true,
          sortOrder: 0
        }
      ]
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchAssignmentTargets("https://cloud.example/base/", "ws-web")
    ).resolves.toEqual(responseBody.targets);
  });

  it("throws when the assignment directory request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({})
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchAssignmentTargets("https://cloud.example/base/", "ws-web")
    ).rejects.toThrow("Assignment directory failed for ws-web");
  });
});
```

- [ ] **Step 2: Run the client test file to verify it fails**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/lib/assignmentDirectoryClient.test.ts
```

Expected: `FAIL` because `fetchAssignmentTargets` does not exist yet.

- [ ] **Step 3: Write the minimal client implementation**

```ts
// apps/web/src/lib/assignmentDirectoryClient.ts
import type { AssignmentTarget } from "@tasklist/core";

const defaultBaseUrl =
  import.meta.env.VITE_CLOUD_BASE_URL ?? "http://localhost:8787";

export async function fetchAssignmentTargets(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string
): Promise<AssignmentTarget[]> {
  const normalizedBaseUrl = new URL(baseUrl);
  normalizedBaseUrl.pathname = "/";
  const requestUrl = new URL(
    `/api/v1/assignment-targets/${encodeURIComponent(workspaceId)}`,
    normalizedBaseUrl
  );

  const response = await fetch(requestUrl.toString(), {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Assignment directory failed for ${workspaceId}`);
  }

  const body = (await response.json()) as {
    workspaceId: string;
    targets: AssignmentTarget[];
  };

  return body.targets;
}
```

- [ ] **Step 4: Run the client tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/lib/assignmentDirectoryClient.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the client slice**

```bash
git add apps/web/src/lib/assignmentDirectoryClient.ts apps/web/src/lib/assignmentDirectoryClient.test.ts
git commit -m "feat: add web assignment directory client"
```

### Task 2: Extend The Web Controller With Assignment Directory State And Rollback Actions

**Files:**
- Modify: `apps/web/src/state/useWebWorkbenchController.ts`
- Create: `apps/web/src/state/useWebWorkbenchController.test.tsx`

- [ ] **Step 1: Write the failing controller tests**

```tsx
// apps/web/src/state/useWebWorkbenchController.test.tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useWebWorkbenchController } from "./useWebWorkbenchController";

function ControllerHarness() {
  const controller = useWebWorkbenchController();

  return (
    <div>
      <span>{controller.assignmentState}</span>
      <span>{controller.syncMessage}</span>
      <button onClick={() => void controller.assignToCurrentUser("task-1")}>
        AssignSelf
      </button>
      <button onClick={() => void controller.clearTaskAssignee("task-1")}>
        ClearAssignee
      </button>
      <button
        onClick={() =>
          void controller.assignTask("task-1", {
            id: "user-2",
            workspaceId: "ws-web",
            name: "Mina",
            kind: "member",
            source: "cloud",
            clientType: null,
            online: true,
            lastSeenAt: "2026-05-15T08:10:00.000Z",
            isCurrent: false,
            sortOrder: 20
          })
        }
      >
        AssignMina
      </button>
      {controller.assignmentTargets.map((target) => (
        <span key={target.id}>{target.name}</span>
      ))}
      {controller.tasks.map((task) => (
        <p key={task.id}>{`${task.title}:${task.assigneeName ?? "未分配"}`}</p>
      ))}
    </div>
  );
}

describe("useWebWorkbenchController", () => {
  it("loads the assignment directory alongside the snapshot", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-1",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "检查浏览器筛选",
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
              updatedAt: "2026-05-14T08:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: [
            {
              id: "me",
              workspaceId: "ws-web",
              name: "当前账号",
              kind: "self",
              source: "cloud",
              clientType: "desktop-app",
              online: true,
              lastSeenAt: "2026-05-15T08:00:00.000Z",
              isCurrent: true,
              sortOrder: 0
            }
          ]
        })
      });

    vi.stubGlobal("fetch", fetchMock);

    render(<ControllerHarness />);

    await screen.findByText("ready");
    expect(screen.getByText("当前账号")).toBeInTheDocument();
  });

  it("rolls back an optimistic self-assignment when the Cloud upsert fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-1",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "检查浏览器筛选",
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
              updatedAt: "2026-05-14T08:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: [
            {
              id: "me",
              workspaceId: "ws-web",
              name: "当前账号",
              kind: "self",
              source: "cloud",
              clientType: "desktop-app",
              online: true,
              lastSeenAt: "2026-05-15T08:00:00.000Z",
              isCurrent: true,
              sortOrder: 0
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({})
      });

    vi.stubGlobal("fetch", fetchMock);

    render(<ControllerHarness />);

    await screen.findByText("ready");
    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("检查浏览器筛选:未分配")).toBeInTheDocument();
      expect(screen.getByText("任务同步失败")).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the controller test file to verify it fails**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/state/useWebWorkbenchController.test.tsx
```

Expected: `FAIL` because the controller does not expose assignment state/actions.

- [ ] **Step 3: Extend the Web controller with assignment reads, optimistic writes, and rollback**

```ts
// apps/web/src/state/useWebWorkbenchController.ts
import type { AssignmentTarget, TaskRecord } from "@tasklist/core";
import { useEffect, useMemo, useState } from "react";

import { fetchAssignmentTargets } from "../lib/assignmentDirectoryClient";
import { fetchWorkspaceSnapshot, pushTaskUpsert } from "../lib/cloudApi";

// ...

export type AssignmentState = "loading" | "ready" | "error";

function updateTaskAssignee(
  tasks: TaskRecord[],
  taskId: string,
  assignee: { assigneeId: string | null; assigneeName: string | null }
): TaskRecord[] {
  return tasks.map((task) =>
    task.id === taskId
      ? {
          ...task,
          assigneeId: assignee.assigneeId,
          assigneeName: assignee.assigneeName,
          updatedAt: new Date().toISOString()
        }
      : task
  );
}

export function useWebWorkbenchController() {
  // existing task/filter state
  const [assignmentTargets, setAssignmentTargets] = useState<AssignmentTarget[]>([]);
  const [assignmentState, setAssignmentState] = useState<AssignmentState>("loading");
  const [assignmentMessage, setAssignmentMessage] = useState<string | null>(null);
  const currentAssignmentTarget =
    assignmentTargets.find((target) => target.isCurrent) ?? null;

  const refreshAssignmentDirectory = useCallback(async () => {
    setAssignmentState("loading");
    setAssignmentMessage(null);

    try {
      const targets = await fetchAssignmentTargets(undefined, DEFAULT_WORKSPACE_ID);
      setAssignmentTargets(targets);
      setAssignmentState("ready");
      return true;
    } catch {
      setAssignmentTargets([]);
      setAssignmentState("error");
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const ok = await refreshAssignmentDirectory();

      if (cancelled) {
        return;
      }

      if (!ok) {
        setAssignmentMessage(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshAssignmentDirectory]);

  async function persistAssignment(
    taskId: string,
    assignee: { assigneeId: string | null; assigneeName: string | null },
    syncingCopy: string
  ) {
    const previousTasks = tasks;
    const nextTasks = sortTasks(updateTaskAssignee(previousTasks, taskId, assignee));
    const nextTask = nextTasks.find((task) => task.id === taskId);

    if (!nextTask) {
      return false;
    }

    setTasks(nextTasks);
    setSyncStatus("syncing");
    setSyncMessage(syncingCopy);
    setAssignmentMessage(null);

    try {
      await pushTaskUpsert(undefined, DEFAULT_WORKSPACE_ID, nextTask);
      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setTasks(previousTasks);
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      setAssignmentMessage("分配更新失败，请重试");
      return false;
    }
  }

  async function assignToCurrentUser(taskId: string) {
    await persistAssignment(
      taskId,
      {
        assigneeId: currentAssignmentTarget?.id ?? DEFAULT_ASSIGNEE_ID,
        assigneeName: currentAssignmentTarget?.name ?? "当前账号"
      },
      "正在同步分配变更"
    );
  }

  async function assignTask(taskId: string, target: AssignmentTarget) {
    await persistAssignment(
      taskId,
      {
        assigneeId: target.id,
        assigneeName: target.name
      },
      "正在同步分配变更"
    );
  }

  async function clearTaskAssignee(taskId: string) {
    await persistAssignment(
      taskId,
      {
        assigneeId: null,
        assigneeName: null
      },
      "正在同步分配变更"
    );
  }

  return {
    // existing controller API
    assignmentTargets,
    assignmentState,
    assignmentMessage,
    currentAssignmentTarget,
    refreshAssignmentDirectory,
    assignToCurrentUser,
    assignTask,
    clearTaskAssignee
  };
}
```

- [ ] **Step 4: Run the controller tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/state/useWebWorkbenchController.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the controller slice**

```bash
git add apps/web/src/state/useWebWorkbenchController.ts apps/web/src/state/useWebWorkbenchController.test.tsx
git commit -m "feat: add web assignment controller state"
```

### Task 3: Wire The Web List Shortcut And Right-Panel Assignment Surface

**Files:**
- Modify: `apps/web/src/components/TaskRow.tsx`
- Modify: `apps/web/src/components/TaskList.tsx`
- Modify: `apps/web/src/components/TaskDetailPanel.tsx`
- Create: `apps/web/src/components/TaskDetailPanel.test.tsx`
- Modify: `apps/web/src/app/WebWorkbench.tsx`
- Modify: `apps/web/src/app/WebWorkbench.test.tsx`
- Modify: `apps/web/src/app/WebWorkbenchInteractions.test.tsx`
- Modify: `apps/web/src/styles/workbench.css`

- [ ] **Step 1: Write the failing detail-panel and app interaction tests**

```tsx
// apps/web/src/components/TaskDetailPanel.test.tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskDetailPanel } from "./TaskDetailPanel";

describe("TaskDetailPanel", () => {
  it("renders assignment loading, error, and target list states", () => {
    const task = {
      id: "task-1",
      workspaceId: "ws-web",
      title: "检查浏览器筛选",
      priority: "A" as const,
      status: "doing" as const,
      pinned: false,
      sortIndex: 10,
      assigneeId: null,
      assigneeName: null,
      versionId: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-14T08:00:00.000Z"
    };

    render(
      <TaskDetailPanel
        task={task}
        assignmentTargets={[
          {
            id: "me",
            workspaceId: "ws-web",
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
            workspaceId: "ws-web",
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
        assignmentState="ready"
        assignmentMessage={null}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "分配给当前账号" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取消分配" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mina" })).toBeInTheDocument();
  });

  it("shows retry copy when the assignment directory fails", () => {
    render(
      <TaskDetailPanel
        task={{
          id: "task-1",
          workspaceId: "ws-web",
          title: "检查浏览器筛选",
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
          updatedAt: "2026-05-14T08:00:00.000Z"
        }}
        assignmentTargets={[]}
        assignmentState="error"
        assignmentMessage="分配更新失败，请重试"
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
      />
    );

    expect(screen.getByText("分配目录暂不可用")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "重试" })).toBeInTheDocument();
  });
});
```

```tsx
// apps/web/src/app/WebWorkbenchInteractions.test.tsx
it("assigns the selected row to the current account from the list shortcut", async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        cursor: "cursor-1",
        tasks: [
          {
            id: "task-1",
            workspaceId: "ws-web",
            title: "检查浏览器筛选",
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
            updatedAt: "2026-05-14T08:00:00.000Z"
          }
        ]
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        targets: [
          {
            id: "user-1",
            workspaceId: "ws-web",
            name: "当前账号",
            kind: "self",
            source: "cloud",
            clientType: "desktop-app",
            online: true,
            lastSeenAt: "2026-05-15T08:00:00.000Z",
            isCurrent: true,
            sortOrder: 0
          }
        ]
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-2"
      })
    });

  render(<WebWorkbench />);

  await screen.findByRole("button", { name: /检查浏览器筛选/i });
  fireEvent.click(screen.getByRole("button", { name: "分配给当前账号" }));

  await waitFor(() => {
    expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    expect(screen.getByText(/当前账号 · 无版本 · 0 个附件/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the Web UI test files to verify they fail**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/components/TaskDetailPanel.test.tsx src/app/WebWorkbenchInteractions.test.tsx src/app/WebWorkbench.test.tsx
```

Expected: `FAIL` because the Web detail panel and list rows do not expose assignment UI yet.

- [ ] **Step 3: Implement the Web assignment UI wiring**

```tsx
// apps/web/src/components/TaskRow.tsx
interface TaskRowProps {
  task: TaskRecord;
  isSelected: boolean;
  onSelect: () => void;
  onAssignToCurrentUser: () => void;
}

export function TaskRow({ task, isSelected, onSelect, onAssignToCurrentUser }: TaskRowProps) {
  return (
    <div className={`task-row ${isSelected ? "task-row--selected" : ""}`}>
      <button
        type="button"
        className="task-row__surface"
        aria-current={isSelected ? "true" : undefined}
        onClick={onSelect}
      >
        {/* existing title / badges / meta */}
      </button>

      <div className="task-row__actions">
        <button
          type="button"
          className="task-row__quick-action"
          onClick={onAssignToCurrentUser}
        >
          分配给当前账号
        </button>
      </div>
    </div>
  );
}
```

```tsx
// apps/web/src/components/TaskList.tsx
interface TaskListProps {
  tasks: TaskRecord[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onAssignToCurrentUser: (taskId: string) => void;
}

export function TaskList({
  tasks,
  selectedTaskId,
  onSelectTask,
  onAssignToCurrentUser
}: TaskListProps) {
  // existing empty state branch

  return (
    <div className="task-list__rows" role="list" aria-label="筛选后的任务">
      {tasks.map((task) => (
        <div key={task.id} role="listitem">
          <TaskRow
            task={task}
            isSelected={task.id === selectedTaskId}
            onSelect={() => onSelectTask(task.id)}
            onAssignToCurrentUser={() => void onAssignToCurrentUser(task.id)}
          />
        </div>
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/components/TaskDetailPanel.tsx
interface TaskDetailPanelProps {
  task: TaskRecord | null;
  assignmentTargets: AssignmentTarget[];
  assignmentState: "loading" | "ready" | "error";
  assignmentMessage: string | null;
  onAssignToCurrentUser: (taskId: string) => void;
  onAssignTask: (taskId: string, target: AssignmentTarget) => void;
  onClearTaskAssignee: (taskId: string) => void;
  onRetryAssignmentDirectory: () => void;
}

function renderAssignmentDirectory(props: TaskDetailPanelProps, task: TaskRecord) {
  if (props.assignmentState === "loading") {
    return <p className="detail-panel__section-copy">正在加载可分配对象</p>;
  }

  if (props.assignmentState === "error") {
    return (
      <div className="detail-panel__assignment-state">
        <p className="detail-panel__section-copy">分配目录暂不可用</p>
        <button type="button" onClick={props.onRetryAssignmentDirectory}>
          重试
        </button>
      </div>
    );
  }

  if (props.assignmentTargets.length === 0) {
    return <p className="detail-panel__section-copy">当前暂无可分配对象</p>;
  }

  return (
    <div className="detail-panel__assignment-list">
      <button type="button" onClick={() => props.onAssignToCurrentUser(task.id)}>
        分配给当前账号
      </button>
      <button type="button" onClick={() => props.onClearTaskAssignee(task.id)}>
        取消分配
      </button>
      {props.assignmentTargets
        .filter((target) => !target.isCurrent)
        .map((target) => (
          <button
            key={target.id}
            type="button"
            onClick={() => props.onAssignTask(task.id, target)}
          >
            {target.name}
          </button>
        ))}
    </div>
  );
}
```

```tsx
// apps/web/src/app/WebWorkbench.tsx
<TaskList
  tasks={controller.tasks}
  selectedTaskId={controller.selectedTaskId}
  onSelectTask={controller.setSelectedTaskId}
  onAssignToCurrentUser={controller.assignToCurrentUser}
/>

<TaskDetailPanel
  task={controller.selectedTask}
  assignmentTargets={controller.assignmentTargets}
  assignmentState={controller.assignmentState}
  assignmentMessage={controller.assignmentMessage}
  onAssignToCurrentUser={controller.assignToCurrentUser}
  onAssignTask={controller.assignTask}
  onClearTaskAssignee={controller.clearTaskAssignee}
  onRetryAssignmentDirectory={controller.refreshAssignmentDirectory}
/>
```

```css
/* apps/web/src/styles/workbench.css */
.task-row {
  display: grid;
  gap: 10px;
}

.task-row__surface {
  width: 100%;
  display: grid;
  gap: 12px;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 0;
}

.task-row__actions {
  display: flex;
  justify-content: end;
}

.task-row__quick-action,
.detail-panel__assignment-list button,
.detail-panel__assignment-state button {
  border: 1px solid var(--wb-line);
  background: rgba(255, 252, 248, 0.9);
  color: var(--wb-text);
  border-radius: var(--wb-radius-md);
  padding: 0.6rem 0.8rem;
}
```

- [ ] **Step 4: Run the Web UI tests to verify they pass**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/components/TaskDetailPanel.test.tsx src/app/WebWorkbenchInteractions.test.tsx src/app/WebWorkbench.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the Web assignment UI slice**

```bash
git add apps/web/src/components/TaskRow.tsx apps/web/src/components/TaskList.tsx apps/web/src/components/TaskDetailPanel.tsx apps/web/src/components/TaskDetailPanel.test.tsx apps/web/src/app/WebWorkbench.tsx apps/web/src/app/WebWorkbench.test.tsx apps/web/src/app/WebWorkbenchInteractions.test.tsx apps/web/src/styles/workbench.css
git commit -m "feat: add web assignment ui"
```

### Task 4: Verify The Web Assignment Flow End-To-End

**Files:**
- No new files expected
- May touch files above if verification exposes mismatches

- [ ] **Step 1: Run the focused Web assignment test set**

Run:

```bash
corepack pnpm --filter @tasklist/web test -- src/lib/assignmentDirectoryClient.test.ts src/state/useWebWorkbenchController.test.tsx src/components/TaskDetailPanel.test.tsx src/app/WebWorkbench.test.tsx src/app/WebWorkbenchInteractions.test.tsx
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

Expected: only the intentionally changed Web assignment files remain, plus the pre-existing untracked docs and `taskList_PRD.md` before the final commit.

- [ ] **Step 5: Commit any final fixes required by verification**

```bash
git add apps/web/src/lib/assignmentDirectoryClient.ts apps/web/src/lib/assignmentDirectoryClient.test.ts apps/web/src/state/useWebWorkbenchController.ts apps/web/src/state/useWebWorkbenchController.test.tsx apps/web/src/components/TaskRow.tsx apps/web/src/components/TaskList.tsx apps/web/src/components/TaskDetailPanel.tsx apps/web/src/components/TaskDetailPanel.test.tsx apps/web/src/app/WebWorkbench.tsx apps/web/src/app/WebWorkbench.test.tsx apps/web/src/app/WebWorkbenchInteractions.test.tsx apps/web/src/styles/workbench.css
git commit -m "feat: add web assignment flow"
```

If verification does not require more changes, stop after the prior task commits and do not create an empty commit.
