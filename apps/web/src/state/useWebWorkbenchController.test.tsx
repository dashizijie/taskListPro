import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AssignmentTarget } from "@tasklist/core";
import { useWebWorkbenchController } from "./useWebWorkbenchController";

const {
  fetchWorkspaceSnapshotMock,
  pushTaskUpsertMock,
  pushTaskDeleteMock,
  fetchAssignmentTargetsMock,
  fetchWorkspaceRoleMock,
  fetchWorkspacesMock,
  fetchWorkspaceVersionsMock,
  createWorkspaceMock,
  renameWorkspaceMock,
  createWorkspaceVersionMock,
  renameWorkspaceVersionMock,
  archiveWorkspaceVersionMock
} = vi.hoisted(() => ({
  fetchWorkspaceSnapshotMock: vi.fn(),
  pushTaskUpsertMock: vi.fn(),
  pushTaskDeleteMock: vi.fn(),
  fetchAssignmentTargetsMock: vi.fn(),
  fetchWorkspaceRoleMock: vi.fn(),
  fetchWorkspacesMock: vi.fn(),
  fetchWorkspaceVersionsMock: vi.fn(),
  createWorkspaceMock: vi.fn(),
  renameWorkspaceMock: vi.fn(),
  createWorkspaceVersionMock: vi.fn(),
  renameWorkspaceVersionMock: vi.fn(),
  archiveWorkspaceVersionMock: vi.fn()
}));

vi.mock("../lib/cloudApi", () => ({
  fetchWorkspaceSnapshot: fetchWorkspaceSnapshotMock,
  pushTaskDelete: pushTaskDeleteMock,
  pushTaskUpsert: pushTaskUpsertMock
}));

vi.mock("../lib/assignmentDirectoryClient", () => ({
  fetchAssignmentTargets: fetchAssignmentTargetsMock
}));

vi.mock("../lib/workspaceRoleClient", () => ({
  fetchWorkspaceRole: fetchWorkspaceRoleMock
}));

vi.mock("../lib/workspaceAdminClient", () => ({
  archiveWorkspaceVersion: archiveWorkspaceVersionMock,
  createWorkspace: createWorkspaceMock,
  createWorkspaceVersion: createWorkspaceVersionMock,
  fetchWorkspaceVersions: fetchWorkspaceVersionsMock,
  fetchWorkspaces: fetchWorkspacesMock,
  renameWorkspace: renameWorkspaceMock,
  renameWorkspaceVersion: renameWorkspaceVersionMock
}));

function createSnapshotTask() {
  return {
    id: "task-1",
    workspaceId: "ws-web",
    title: "修正浏览器分配状态",
    priority: "B" as const,
    status: "todo" as const,
    pinned: false,
    sortIndex: 10,
    assigneeId: null,
    assigneeName: null,
    versionId: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: false,
    updatedAt: "2026-05-15T08:00:00.000Z"
  };
}

function createCurrentTarget(overrides?: Partial<AssignmentTarget>): AssignmentTarget {
  return {
    id: "user-current-7",
    workspaceId: "ws-web",
    name: "当前账号",
    kind: "self",
    source: "cloud",
    clientType: "web-app",
    online: true,
    lastSeenAt: "2026-05-15T08:10:00.000Z",
    isCurrent: true,
    sortOrder: 0,
    ...overrides
  };
}

function createWorkspaceSummary(overrides?: {
  createdByName?: string;
  id?: string;
  name?: string;
}) {
  return {
    id: overrides?.id ?? "ws-web",
    name: overrides?.name ?? "浏览器工作区",
    createdByName: overrides?.createdByName ?? "Alex",
    adminSecretHash: null,
    createdAt: "2026-05-14T08:00:00.000Z",
    updatedAt: "2026-05-14T08:00:00.000Z"
  };
}

function ControllerHarness() {
  const controller = useWebWorkbenchController();
  const [lastRefreshResult, setLastRefreshResult] = useState("no-refresh-result");

  return (
    <div>
      <span>{controller.assignmentState}</span>
      <span>{controller.assignmentMessage ?? "no-assignment-message"}</span>
      <span>{controller.taskDetailsMessage ?? "no-task-details-message"}</span>
      <span>{controller.assignmentPendingTaskId ?? "no-assignment-pending-task"}</span>
      <span>{controller.isAssignmentMutating ? "assignment-busy" : "assignment-idle"}</span>
      <span>{controller.syncStatus}</span>
      <span>{controller.syncMessage}</span>
      <span>{controller.workspaceRoleState}</span>
      <span>{controller.currentWorkspaceRole ?? "no-workspace-role"}</span>
      <span>{controller.canManageWorkspace ? "can-manage-workspace" : "cannot-manage-workspace"}</span>
      <span>{controller.currentWorkspace?.name ?? "no-current-workspace"}</span>
      <span>{controller.currentMemberName ?? "no-current-member-name"}</span>
      <span>{controller.currentAssignmentTarget?.id ?? "no-current-target"}</span>
      <span>{controller.selectedTaskId ?? "no-selected-task"}</span>
      <span>{controller.selectedTask?.title ?? "no-selected-task-title"}</span>
      <span>{lastRefreshResult}</span>
      <span>{`task-order:${controller.tasks.map((task) => task.id).join(">")}`}</span>
      <button
        onClick={async () => {
          const result = await controller.refreshAssignmentDirectory();
          setLastRefreshResult(String(result));
        }}
      >
        RefreshDirectory
      </button>
      <button onClick={() => void controller.createTask("并发新任务")}>CreateTask</button>
      <button
        onClick={() =>
          void controller.updateTaskDetails("task-1", {
            title: "已编辑的浏览器任务",
            priority: "S",
            status: "doing"
          })
        }
      >
        UpdateTaskDetails
      </button>
      <button
        onClick={() =>
          void controller.updateTaskDetails("task-1", {
            title: "   "
          })
        }
      >
        UpdateBlankTitle
      </button>
      <button
        onClick={() =>
          void controller.updateTaskDetails("task-1", {
            pinned: true,
            hasAlert: true,
            status: "done"
          })
        }
      >
        UpdateTaskQuickState
      </button>
      <button
        onClick={() =>
          void controller.updateTaskDetails("task-1", {
            attachmentCount: 1
          })
        }
      >
        AddAttachment
      </button>
      <button onClick={() => void controller.deleteTask("task-1")}>DeleteTask1</button>
      <button onClick={() => void controller.deleteTask("task-2")}>DeleteTask2</button>
      <button onClick={() => void controller.moveTaskToTop("task-2")}>MoveTask2ToTop</button>
      <button onClick={() => void controller.assignToCurrentUser("task-1")}>AssignSelf</button>
      <button
        onClick={() =>
          void controller.enterWorkspace({
            memberName: "Mina",
            workspaceId: "ws-desktop"
          })
        }
      >
        EnterDesktopWorkspace
      </button>
      <button
        onClick={() =>
          void controller.createWorkspace({
            createdByName: "晴子",
            name: "移动端筹备"
          })
        }
      >
        CreateWorkspace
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
            lastSeenAt: "2026-05-15T08:12:00.000Z",
            isCurrent: false,
            sortOrder: 20
          })
        }
      >
        AssignMina
      </button>
      <button
        onClick={() =>
          void controller.assignTask("task-2", {
            id: "user-2",
            workspaceId: "ws-web",
            name: "Mina",
            kind: "member",
            source: "cloud",
            clientType: null,
            online: true,
            lastSeenAt: "2026-05-15T08:12:00.000Z",
            isCurrent: false,
            sortOrder: 20
          })
        }
      >
        AssignTask2Mina
      </button>
      <button onClick={() => void controller.clearTaskAssignee("task-1")}>ClearAssignee</button>
      <button onClick={() => controller.setQuickFilter("unassigned")}>QuickUnassigned</button>
      <button onClick={() => controller.setSelectedTaskId("task-2")}>SelectTask2</button>
      {controller.assignmentTargets.map((target) => (
        <span key={target.id}>{`${target.id}:${target.name}`}</span>
      ))}
      {controller.tasks.map((task) => (
        <span key={task.id}>{`${task.id}:${task.title}:${task.priority}:${task.status}:${task.assigneeId ?? "none"}:${task.assigneeName ?? "none"}:${String(task.pinned)}:${String(task.hasAlert)}`}</span>
      ))}
      {controller.tasks.map((task) => (
        <span key={`${task.id}-attachments`}>{`${task.id}:attachments:${task.attachmentCount}`}</span>
      ))}
    </div>
  );
}

describe("useWebWorkbenchController", () => {
  beforeEach(() => {
    localStorage.clear();
    fetchWorkspaceSnapshotMock.mockReset();
    pushTaskUpsertMock.mockReset();
    pushTaskDeleteMock.mockReset();
    fetchAssignmentTargetsMock.mockReset();
    fetchWorkspaceRoleMock.mockReset();
    fetchWorkspacesMock.mockReset();
    fetchWorkspaceVersionsMock.mockReset();
    createWorkspaceMock.mockReset();
    renameWorkspaceMock.mockReset();
    createWorkspaceVersionMock.mockReset();
    renameWorkspaceVersionMock.mockReset();
    archiveWorkspaceVersionMock.mockReset();

    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-1",
      tasks: [createSnapshotTask()]
    });
    fetchAssignmentTargetsMock.mockResolvedValue([createCurrentTarget()]);
    fetchWorkspaceRoleMock.mockResolvedValue({
      workspaceId: "ws-web",
      role: "admin"
    });
    fetchWorkspacesMock.mockResolvedValue([createWorkspaceSummary()]);
    fetchWorkspaceVersionsMock.mockResolvedValue([]);
    createWorkspaceMock.mockResolvedValue(
      createWorkspaceSummary({
        id: "ws-mobile",
        name: "移动端筹备",
        createdByName: "晴子"
      })
    );
    pushTaskUpsertMock.mockResolvedValue({
      workspaceId: "ws-web",
      accepted: ["task-1"],
      cursor: "cursor-2"
    });
    pushTaskDeleteMock.mockResolvedValue({
      workspaceId: "ws-web",
      accepted: ["task-1"],
      cursor: "cursor-3"
    });
  });

  afterEach(() => {
    cleanup();
    vi.resetModules();
  });

  it("loads assignment directory on boot and transitions assignmentState to ready", async () => {
    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("ready")).toBeInTheDocument();
    });

    expect(fetchAssignmentTargetsMock).toHaveBeenCalledWith(undefined, "ws-web");
    expect(screen.getByText("user-current-7:当前账号")).toBeInTheDocument();
    expect(screen.getByText("user-current-7")).toBeInTheDocument();
  });

  it("loads workspace role awareness on boot", async () => {
    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("role-ready")).toBeInTheDocument();
    });

    expect(fetchWorkspaceRoleMock).toHaveBeenCalledWith(undefined, "ws-web");
    expect(screen.getByText("admin")).toBeInTheDocument();
    expect(screen.getByText("can-manage-workspace")).toBeInTheDocument();
  });

  it("keeps management disabled when workspace role cannot be loaded", async () => {
    fetchWorkspaceRoleMock.mockRejectedValue(new Error("role offline"));

    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("role-error")).toBeInTheDocument();
    });

    expect(screen.getByText("no-workspace-role")).toBeInTheDocument();
    expect(screen.getByText("cannot-manage-workspace")).toBeInTheDocument();
  });

  it("loads local workspace identity and marks the creator browser as admin", async () => {
    localStorage.setItem(
      "tasklist.web.workspaceIdentity",
      JSON.stringify({
        currentWorkspaceId: "ws-web",
        currentMemberName: "Alex",
        adminWorkspaceIds: ["ws-web"]
      })
    );

    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("浏览器工作区")).toBeInTheDocument();
    });

    expect(screen.getByText("Alex")).toBeInTheDocument();
    expect(screen.getByText("can-manage-workspace")).toBeInTheDocument();
  });

  it("does not grant admin access to a same-name member without local admin proof", async () => {
    localStorage.setItem(
      "tasklist.web.workspaceIdentity",
      JSON.stringify({
        currentWorkspaceId: "ws-web",
        currentMemberName: "Alex",
        adminWorkspaceIds: []
      })
    );

    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("浏览器工作区")).toBeInTheDocument();
    });

    expect(screen.getByText("Alex")).toBeInTheDocument();
    expect(screen.getByText("cannot-manage-workspace")).toBeInTheDocument();
  });

  it("enters a selected workspace with a local member name", async () => {
    fetchWorkspacesMock.mockResolvedValue([
      createWorkspaceSummary(),
      createWorkspaceSummary({
        id: "ws-desktop",
        name: "桌面工作区",
        createdByName: "Mina"
      })
    ]);

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "EnterDesktopWorkspace" }));

    await waitFor(() => {
      expect(screen.getByText("桌面工作区")).toBeInTheDocument();
    });

    expect(screen.getByText("Mina")).toBeInTheDocument();
    expect(fetchWorkspaceSnapshotMock).toHaveBeenCalledWith(undefined, "ws-desktop");
    expect(fetchAssignmentTargetsMock).toHaveBeenCalledWith(undefined, "ws-desktop");
  });

  it("creates a workspace and stores local admin proof", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "CreateWorkspace" }));

    await waitFor(() => {
      expect(screen.getByText("移动端筹备")).toBeInTheDocument();
    });

    expect(screen.getByText("晴子")).toBeInTheDocument();
    expect(screen.getByText("can-manage-workspace")).toBeInTheDocument();
    expect(createWorkspaceMock).toHaveBeenCalledWith(undefined, {
      createdByName: "晴子",
      name: "移动端筹备"
    });
    expect(JSON.parse(localStorage.getItem("tasklist.web.workspaceIdentity") ?? "{}")).toEqual({
      currentWorkspaceId: "ws-mobile",
      currentMemberName: "晴子",
      adminWorkspaceIds: ["ws-mobile"]
    });
  });

  it("rolls back optimistic self assignment when the Cloud upsert fails", async () => {
    pushTaskUpsertMock.mockRejectedValue(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")).toBeInTheDocument();
    });

    expect(screen.getByText("error")).toBeInTheDocument();
    expect(screen.getByText("任务同步失败")).toBeInTheDocument();
    expect(screen.getByText("分配更新失败，请重试")).toBeInTheDocument();
  });

  it("assignToCurrentUser prefers the current directory target over the default env assignee id", async () => {
    fetchAssignmentTargetsMock.mockResolvedValue([
      createCurrentTarget({
        id: "browser-self-9",
        name: "当前账号"
      })
    ]);

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:browser-self-9:当前账号:false:false")).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledWith(
      undefined,
      "ws-web",
      expect.objectContaining({
        assigneeId: "browser-self-9",
        assigneeName: "当前账号"
      })
    );
  });

  it("does not self-assign before the current directory target is ready", async () => {
    let resolveTargets!: (value: AssignmentTarget[]) => void;
    const pendingTargets = new Promise<AssignmentTarget[]>((resolve) => {
      resolveTargets = resolve;
    });

    fetchAssignmentTargetsMock.mockReturnValueOnce(pendingTargets);

    render(<ControllerHarness />);

    await waitFor(() => {
      expect(screen.getByText("loading")).toBeInTheDocument();
      expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    expect(pushTaskUpsertMock).not.toHaveBeenCalled();
    expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")).toBeInTheDocument();

    resolveTargets([createCurrentTarget({ id: "browser-self-9" })]);

    await waitFor(() => {
      expect(screen.getByText("ready")).toBeInTheDocument();
      expect(screen.getByText("browser-self-9")).toBeInTheDocument();
    });
  });

  it("preserves cached directory targets when manual refresh fails and returns false", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fetchAssignmentTargetsMock.mockRejectedValueOnce(new Error("offline"));

    fireEvent.click(screen.getByRole("button", { name: "RefreshDirectory" }));

    await waitFor(() => {
      expect(screen.getByText("false")).toBeInTheDocument();
    });

    expect(screen.getByText("error")).toBeInTheDocument();
    expect(screen.getByText("user-current-7:当前账号")).toBeInTheDocument();
    expect(screen.getByText("no-assignment-message")).toBeInTheDocument();
  });

  it("clears a stale assignment write error when retrying the directory refresh", async () => {
    pushTaskUpsertMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("分配更新失败，请重试")).toBeInTheDocument();
    });

    fetchAssignmentTargetsMock.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "RefreshDirectory" }));

    await waitFor(() => {
      expect(screen.getByText("false")).toBeInTheDocument();
      expect(screen.getByText("no-assignment-message")).toBeInTheDocument();
    });
  });

  it("reselects the current visible task when assignment removes the selected task from the active view", async () => {
    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-2",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "只在未分配视图出现的任务",
          sortIndex: 20
        }
      ]
    });

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "QuickUnassigned" }));
    fireEvent.click(screen.getByRole("button", { name: "SelectTask2" }));

    await waitFor(() => {
      expect(screen.getByText("task-2")).toBeInTheDocument();
      expect(screen.getByText("只在未分配视图出现的任务")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "AssignTask2Mina" }));

    await waitFor(() => {
      expect(screen.getByText("task-1")).toBeInTheDocument();
      expect(screen.getByText("修正浏览器分配状态")).toBeInTheDocument();
    });
  });

  it("blocks overlapping assignment writes until the active assignment sync completes", async () => {
    let resolveUpsert!: () => void;
    const pendingUpsert = new Promise((resolve) => {
      resolveUpsert = () => resolve(undefined);
    });

    pushTaskUpsertMock.mockImplementationOnce(() => pendingUpsert);

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));
    fireEvent.click(screen.getByRole("button", { name: "AssignMina" }));

    await waitFor(() => {
      expect(screen.getByText("assignment-busy")).toBeInTheDocument();
      expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:user-current-7:当前账号:false:false")).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledTimes(1);

    resolveUpsert();

    await waitFor(() => {
      expect(screen.getByText("assignment-idle")).toBeInTheDocument();
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("shows assignment failure copy only for the task that failed", async () => {
    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-3",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "第二条任务",
          sortIndex: 20
        }
      ]
    });
    pushTaskUpsertMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("分配更新失败，请重试")).toBeInTheDocument();
      expect(screen.getByText("task-1")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "SelectTask2" }));

    await waitFor(() => {
      expect(screen.getByText("task-2")).toBeInTheDocument();
      expect(screen.getByText("第二条任务")).toBeInTheDocument();
      expect(screen.getByText("no-assignment-message")).toBeInTheDocument();
    });
  });

  it("blocks task creation while an assignment sync is in flight", async () => {
    let resolveUpsert!: () => void;
    const pendingUpsert = new Promise((resolve) => {
      resolveUpsert = () => resolve(undefined);
    });

    pushTaskUpsertMock.mockImplementationOnce(() => pendingUpsert);

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AssignSelf" }));

    await waitFor(() => {
      expect(screen.getByText("assignment-busy")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "CreateTask" }));

    expect(screen.queryByText(/并发新任务/)).not.toBeInTheDocument();
    expect(pushTaskUpsertMock).toHaveBeenCalledTimes(1);

    resolveUpsert();

    await waitFor(() => {
      expect(screen.getByText("assignment-idle")).toBeInTheDocument();
    });
  });

  it("skips no-op assignment writes when the assignee is already unchanged", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "ClearAssignee" }));

    expect(pushTaskUpsertMock).not.toHaveBeenCalled();
    expect(screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")).toBeInTheDocument();
    expect(screen.getByText("assignment-idle")).toBeInTheDocument();
  });

  it("optimistically updates editable task fields and syncs the changed task", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "UpdateTaskDetails" }));

    await waitFor(() => {
      expect(
        screen.getByText("task-1:已编辑的浏览器任务:S:doing:none:none:false:false")
      ).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledWith(
      undefined,
      "ws-web",
      expect.objectContaining({
        id: "task-1",
        title: "已编辑的浏览器任务",
        priority: "S",
        status: "doing"
      })
    );
  });

  it("rolls back editable task field changes when the Cloud upsert fails", async () => {
    pushTaskUpsertMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "UpdateTaskDetails" }));

    await waitFor(() => {
      expect(
        screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")
      ).toBeInTheDocument();
    });

    expect(screen.getByText("error")).toBeInTheDocument();
    expect(screen.getByText("任务同步失败")).toBeInTheDocument();
    expect(screen.getByText("详情更新失败，请重试")).toBeInTheDocument();
  });

  it("shows detail failure copy only for the task that failed", async () => {
    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-4",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "第二条详情任务",
          sortIndex: 20
        }
      ]
    });
    pushTaskUpsertMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "UpdateTaskDetails" }));

    await waitFor(() => {
      expect(screen.getByText("详情更新失败，请重试")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "SelectTask2" }));

    await waitFor(() => {
      expect(screen.getByText("task-2")).toBeInTheDocument();
      expect(screen.getByText("第二条详情任务")).toBeInTheDocument();
      expect(screen.getByText("no-task-details-message")).toBeInTheDocument();
    });
  });

  it("does not update a task title to a blank value", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "UpdateBlankTitle" }));

    expect(pushTaskUpsertMock).not.toHaveBeenCalled();
    expect(
      screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")
    ).toBeInTheDocument();
  });

  it("optimistically updates task quick state fields and syncs the changed task", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "UpdateTaskQuickState" }));

    await waitFor(() => {
      expect(
        screen.getByText("task-1:修正浏览器分配状态:B:done:none:none:true:true")
      ).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledWith(
      undefined,
      "ws-web",
      expect.objectContaining({
        id: "task-1",
        pinned: true,
        hasAlert: true,
        status: "done"
      })
    );
  });

  it("optimistically increments attachment count and syncs the changed task", async () => {
    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "AddAttachment" }));

    await waitFor(() => {
      expect(screen.getByText("task-1:attachments:1")).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledWith(
      undefined,
      "ws-web",
      expect.objectContaining({
        id: "task-1",
        attachmentCount: 1
      })
    );
  });

  it("optimistically deletes a task, syncs deletion, and selects the next visible task", async () => {
    let resolveDelete!: () => void;
    const pendingDelete = new Promise((resolve) => {
      resolveDelete = () => resolve(undefined);
    });

    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-5",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "删除后保留的任务",
          sortIndex: 20
        }
      ]
    });
    pushTaskDeleteMock.mockImplementationOnce(() => pendingDelete);

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "DeleteTask1" }));

    await waitFor(() => {
      expect(
        screen.queryByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")
      ).not.toBeInTheDocument();
      expect(screen.getByText("task-2")).toBeInTheDocument();
      expect(screen.getByText("删除后保留的任务")).toBeInTheDocument();
    });

    expect(screen.getByText("正在删除任务")).toBeInTheDocument();
    expect(pushTaskDeleteMock).toHaveBeenCalledWith(undefined, "ws-web", "task-1");

    resolveDelete();

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("rolls back task deletion when the Cloud delete fails", async () => {
    pushTaskDeleteMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "DeleteTask1" }));

    await waitFor(() => {
      expect(
        screen.getByText("task-1:修正浏览器分配状态:B:todo:none:none:false:false")
      ).toBeInTheDocument();
      expect(screen.getByText("任务删除失败，请重试")).toBeInTheDocument();
    });

    expect(screen.getByText("error")).toBeInTheDocument();
    expect(screen.getByText("任务同步失败")).toBeInTheDocument();
  });

  it("moves a task to the top of the current sort order and syncs the changed task", async () => {
    let resolveUpsert!: () => void;
    const pendingUpsert = new Promise((resolve) => {
      resolveUpsert = () => resolve(undefined);
    });

    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-6",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "需要移到顶部的任务",
          sortIndex: 20
        }
      ]
    });
    pushTaskUpsertMock.mockImplementationOnce(() => pendingUpsert);

    render(<ControllerHarness />);

    await screen.findByText("ready");
    expect(screen.getByText("task-order:task-1>task-2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "MoveTask2ToTop" }));

    await waitFor(() => {
      expect(screen.getByText("task-order:task-2>task-1")).toBeInTheDocument();
      expect(screen.getByText("正在移动任务")).toBeInTheDocument();
    });

    expect(pushTaskUpsertMock).toHaveBeenCalledWith(
      undefined,
      "ws-web",
      expect.objectContaining({
        id: "task-2",
        sortIndex: 0
      })
    );

    resolveUpsert();

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("rolls back moving a task to the top when the Cloud upsert fails", async () => {
    fetchWorkspaceSnapshotMock.mockResolvedValue({
      workspaceId: "ws-web",
      cursor: "cursor-7",
      tasks: [
        createSnapshotTask(),
        {
          ...createSnapshotTask(),
          id: "task-2",
          title: "移动失败任务",
          sortIndex: 20
        }
      ]
    });
    pushTaskUpsertMock.mockRejectedValueOnce(new Error("boom"));

    render(<ControllerHarness />);

    await screen.findByText("ready");

    fireEvent.click(screen.getByRole("button", { name: "SelectTask2" }));
    fireEvent.click(screen.getByRole("button", { name: "MoveTask2ToTop" }));

    await waitFor(() => {
      expect(screen.getByText("task-order:task-1>task-2")).toBeInTheDocument();
      expect(screen.getByText("任务移动失败，请重试")).toBeInTheDocument();
    });

    expect(screen.getByText("error")).toBeInTheDocument();
    expect(screen.getByText("任务同步失败")).toBeInTheDocument();
  });
});
