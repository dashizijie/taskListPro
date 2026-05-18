import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WebWorkbench } from "./WebWorkbench";

const {
  fetchWorkspaceRoleMock,
  fetchWorkspacesMock,
  fetchWorkspaceVersionsMock,
  createWorkspaceVersionMock,
  renameWorkspaceVersionMock,
  archiveWorkspaceVersionMock,
  createTaskAttachmentMock,
  deleteTaskAttachmentMock,
  fetchTaskAttachmentsMock
} = vi.hoisted(() => ({
  fetchWorkspaceRoleMock: vi.fn(),
  fetchWorkspacesMock: vi.fn(),
  fetchWorkspaceVersionsMock: vi.fn(),
  createWorkspaceVersionMock: vi.fn(),
  renameWorkspaceVersionMock: vi.fn(),
  archiveWorkspaceVersionMock: vi.fn(),
  createTaskAttachmentMock: vi.fn(),
  deleteTaskAttachmentMock: vi.fn(),
  fetchTaskAttachmentsMock: vi.fn()
}));

vi.mock("../lib/workspaceRoleClient", () => ({
  fetchWorkspaceRole: fetchWorkspaceRoleMock
}));

vi.mock("../lib/workspaceAdminClient", () => ({
  archiveWorkspaceVersion: archiveWorkspaceVersionMock,
  createWorkspace: vi.fn(),
  createWorkspaceVersion: createWorkspaceVersionMock,
  fetchWorkspaceVersions: fetchWorkspaceVersionsMock,
  fetchWorkspaces: fetchWorkspacesMock,
  renameWorkspace: vi.fn(),
  renameWorkspaceVersion: renameWorkspaceVersionMock
}));

vi.mock("../lib/attachmentClient", () => ({
  createTaskAttachment: createTaskAttachmentMock,
  deleteTaskAttachment: deleteTaskAttachmentMock,
  fetchTaskAttachments: fetchTaskAttachmentsMock
}));

function createDeferredResponse<T>() {
  let resolvePromise: (value: T) => void = () => undefined;
  let rejectPromise: (reason?: unknown) => void = () => undefined;
  const controlledPromise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  return {
    promise: controlledPromise,
    resolve: resolvePromise,
    reject: rejectPromise
  };
}

function getTaskList() {
  return screen.getByRole("list", { name: "筛选后的任务" });
}

function getTaskRow(taskId: string) {
  const row = getTaskList().querySelector(`[data-task-id="${taskId}"]`);

  if (!(row instanceof HTMLElement)) {
    throw new Error(`Task row not found for ${taskId}`);
  }

  return row;
}

function getTaskSelectButton(taskId: string) {
  const button = getTaskRow(taskId).querySelector(".task-row__select");

  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`Task select button not found for ${taskId}`);
  }

  return button;
}

function queryTaskSelectButton(taskId: string) {
  const row = getTaskList().querySelector(`[data-task-id="${taskId}"]`);

  if (!(row instanceof HTMLElement)) {
    return null;
  }

  const button = row.querySelector(".task-row__select");
  return button instanceof HTMLButtonElement ? button : null;
}

describe("WebWorkbench interactions", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchWorkspaceRoleMock.mockResolvedValue({
      workspaceId: "ws-web",
      role: "admin"
    });
    fetchWorkspacesMock.mockResolvedValue([
      {
        id: "ws-web",
        name: "浏览器工作区",
        createdByName: "Alex",
        adminSecretHash: null,
        createdAt: "2026-05-14T08:00:00.000Z",
        updatedAt: "2026-05-14T08:00:00.000Z"
      }
    ]);
    fetchWorkspaceVersionsMock.mockResolvedValue([]);
    createWorkspaceVersionMock.mockResolvedValue({
      id: "v2",
      workspaceId: "ws-web",
      name: "内测版本",
      archivedAt: null,
      createdAt: "2026-05-18T08:00:00.000Z",
      updatedAt: "2026-05-18T08:00:00.000Z"
    });
    renameWorkspaceVersionMock.mockResolvedValue({
      id: "v1",
      workspaceId: "ws-web",
      name: "发布验收",
      archivedAt: null,
      createdAt: "2026-05-14T08:00:00.000Z",
      updatedAt: "2026-05-18T08:00:00.000Z"
    });
    archiveWorkspaceVersionMock.mockResolvedValue({
      id: "v1",
      workspaceId: "ws-web",
      name: "发布验收",
      archivedAt: "2026-05-18T08:05:00.000Z",
      createdAt: "2026-05-14T08:00:00.000Z",
      updatedAt: "2026-05-18T08:05:00.000Z"
    });
    fetchTaskAttachmentsMock.mockResolvedValue([]);
    createTaskAttachmentMock.mockResolvedValue({
      id: "attachment-1",
      workspaceId: "ws-web",
      taskId: "task-2",
      name: "粘贴附件.md",
      fileName: "粘贴附件.md",
      mimeType: "text/markdown",
      size: 7,
      available: true,
      sourceType: "cloud",
      storageId: "cloud:ws-web:task-2:attachment-1",
      previewUrl: "/preview",
      downloadUrl: "/download",
      checksum: null,
      createdAt: "2026-05-18T08:00:00.000Z",
      updatedAt: "2026-05-18T08:00:00.000Z",
      deletedAt: null
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    fetchWorkspaceRoleMock.mockReset();
    fetchWorkspacesMock.mockReset();
    fetchWorkspaceVersionsMock.mockReset();
    createWorkspaceVersionMock.mockReset();
    renameWorkspaceVersionMock.mockReset();
    archiveWorkspaceVersionMock.mockReset();
    createTaskAttachmentMock.mockReset();
    deleteTaskAttachmentMock.mockReset();
    fetchTaskAttachmentsMock.mockReset();
    localStorage.clear();
  });

  it("shows the current workspace and local member name in the topbar", async () => {
    localStorage.setItem(
      "tasklist.web.workspaceIdentity",
      JSON.stringify({
        currentWorkspaceId: "ws-web",
        currentMemberName: "Alex",
        adminWorkspaceIds: ["ws-web"]
      })
    );
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-identity",
          tasks: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    const banner = screen.getByRole("banner", { name: "浏览器任务工作台" });

    await waitFor(() => {
      expect(within(banner).getByText("浏览器工作区 / Alex")).toBeInTheDocument();
    });
  });

  it("lets local admins create, rename, and archive workspace versions from the drawer", async () => {
    localStorage.setItem(
      "tasklist.web.workspaceIdentity",
      JSON.stringify({
        currentWorkspaceId: "ws-web",
        currentMemberName: "Alex",
        adminWorkspaceIds: ["ws-web"]
      })
    );
    fetchWorkspaceVersionsMock.mockResolvedValue([
      {
        id: "v1",
        workspaceId: "ws-web",
        name: "发布看板",
        archivedAt: null,
        createdAt: "2026-05-14T08:00:00.000Z",
        updatedAt: "2026-05-14T08:00:00.000Z"
      }
    ]);
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-admin-version",
          tasks: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    await screen.findByText("浏览器工作区 / Alex");

    fireEvent.click(screen.getByRole("button", { name: "工作区管理" }));

    const versionRow = screen.getByRole("group", { name: "发布看板 版本管理" });
    const versionNameInput = within(versionRow).getByLabelText("版本名称");

    fireEvent.change(versionNameInput, {
      target: { value: "发布验收" }
    });
    await waitFor(() => {
      expect(versionNameInput).toHaveValue("发布验收");
    });
    fireEvent.click(within(versionRow).getByRole("button", { name: "重命名" }));

    await waitFor(() => {
      expect(renameWorkspaceVersionMock).toHaveBeenCalledWith(
        undefined,
        "ws-web",
        "v1",
        "发布验收"
      );
    });

    const renamedVersionRow = screen.getByRole("group", { name: "发布验收 版本管理" });

    fireEvent.click(within(renamedVersionRow).getByRole("button", { name: "归档" }));

    await waitFor(() => {
      expect(archiveWorkspaceVersionMock).toHaveBeenCalledWith(
        undefined,
        "ws-web",
        "v1"
      );
    });

    fireEvent.change(screen.getByLabelText("新增版本名称"), {
      target: { value: "内测版本" }
    });
    fireEvent.click(screen.getByRole("button", { name: "新增版本" }));

    await waitFor(() => {
      expect(createWorkspaceVersionMock).toHaveBeenCalledWith(
        undefined,
        "ws-web",
        "内测版本"
      );
    });
  });

  it("updates the detail panel when a task is selected", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-4",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "检查浏览器筛选",
              priority: "A",
              status: "doing",
              pinned: true,
              sortIndex: 10,
              assigneeId: "user-1",
              assigneeName: "Me",
              versionId: "v1",
              versionName: "发布看板",
              attachmentCount: 2,
              hasAlert: false,
              updatedAt: "2026-05-14T08:00:00.000Z"
            },
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "整理运维评审",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 20,
              assigneeId: "user-2",
              assigneeName: "Mina",
              versionId: "v2",
              versionName: "运维评审",
              attachmentCount: 0,
              hasAlert: true,
              updatedAt: "2026-05-13T08:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });
    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    expect(within(detailPanel).getByRole("heading", { name: "检查浏览器筛选" })).toBeInTheDocument();
    expect(within(detailPanel).getByText("当前账号")).toBeInTheDocument();
    expect(within(detailPanel).getByText("2 个已关联文件")).toBeInTheDocument();

    fireEvent.click(getTaskSelectButton("task-2"));

    await waitFor(() => {
      expect(
        within(detailPanel).getByRole("heading", { name: "整理运维评审" })
      ).toBeInTheDocument();
    });

    expect(within(detailPanel).getByText("Mina")).toBeInTheDocument();
    expect(within(detailPanel).getByText("尚未同步任何附件")).toBeInTheDocument();
  });

  it("adds pasted attachments to the currently selected task", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-attachment",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "先加载的任务",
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
            },
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "当前选中的任务",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T08:00:00.000Z"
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
        json: async () => ({
          accepted: ["task-2"],
          cursor: "cursor-attachment-updated"
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.click(getTaskSelectButton("task-2"));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "当前选中的任务" })
      ).toBeInTheDocument();
    });

    fireEvent.paste(window, {
      clipboardData: {
        files: [new File(["# paste"], "粘贴附件.md", { type: "text/markdown" })]
      }
    });

    await waitFor(() => {
      expect(within(getTaskRow("task-2")).getByText(/1 个附件/)).toBeInTheDocument();
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });
    expect(within(detailPanel).getByText("1 个已关联文件")).toBeInTheDocument();
    expect(within(getTaskRow("task-1")).getByText(/0 个附件/)).toBeInTheDocument();

    const upsertBody = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body));
    expect(upsertBody.messages[0].entityId).toBe("task-2");
    expect(upsertBody.messages[0].payload.attachmentCount).toBe(1);
  });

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
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-long")).toBeInTheDocument();
    });

    const row = getTaskRow("task-long");
    expect(within(row).getByText(longTitle)).toHaveClass("task-row__title");
    expect(row).toHaveClass("task-row--adaptive");
  });

  it("keeps current-account assignment actions disabled until the assignment directory is ready", async () => {
    const deferredTargets = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        workspaceId: string;
        targets: Array<{
          id: string;
          workspaceId: string;
          name: string;
          kind: string;
          source: string;
          clientType: string | null;
          online: boolean;
          lastSeenAt: string | null;
          isCurrent: boolean;
          sortOrder: number;
        }>;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-early",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "等待目录任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockImplementationOnce(() => deferredTargets.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    expect(
      within(getTaskRow("task-1")).getByRole("button", {
        name: /分配给当前账号/
      })
    ).toBeDisabled();
    expect(
      within(screen.getByRole("complementary", { name: "任务详情" })).getByRole("button", {
        name: "分配给当前账号"
      })
    ).toBeDisabled();

    deferredTargets.resolve({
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
            clientType: "web-app",
            online: true,
            lastSeenAt: null,
            isCurrent: true,
            sortOrder: 0
          }
        ]
      })
    });

    await waitFor(() => {
      expect(
        within(getTaskRow("task-1")).getByRole("button", {
          name: /分配给当前账号/
        })
      ).not.toBeDisabled();
      expect(
        within(screen.getByRole("complementary", { name: "任务详情" })).getByRole("button", {
          name: "分配给当前账号"
        })
      ).not.toBeDisabled();
    });
  });

  it("supports assignment shortcuts, keeps list and detail in sync, and reselects a visible task under the unassigned filter", async () => {
    const deferredSelfUpsert = createDeferredResponse<{ ok: boolean; json: () => Promise<unknown> }>();
    const deferredMinaUpsert = createDeferredResponse<{ ok: boolean; json: () => Promise<unknown> }>();
    const deferredUnassignedUpsert = createDeferredResponse<{ ok: boolean; json: () => Promise<unknown> }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-7",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "未分配任务一",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "未分配任务二",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            },
            {
              id: "task-3",
              workspaceId: "ws-web",
              title: "未分配任务三",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 30,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T06:00:00.000Z"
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
            },
            {
              id: "user-1",
              workspaceId: "ws-web",
              name: "当前账号",
              kind: "self",
              source: "cloud",
              clientType: "web-app",
              online: true,
              lastSeenAt: null,
              isCurrent: true,
              sortOrder: 0
            }
          ]
        })
      })
      .mockImplementationOnce(() => deferredSelfUpsert.promise)
      .mockImplementationOnce(() => deferredMinaUpsert.promise)
      .mockImplementationOnce(() => deferredUnassignedUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });
    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });
    const secondTaskSelectButton = getTaskSelectButton("task-2");
    const secondTaskRow = getTaskRow("task-2");

    // 1) Middle column shortcut assigns immediately and does not change the open detail panel.
    expect(secondTaskRow).not.toBeNull();
    expect(within(detailPanel).getByRole("heading", { name: "未分配任务一" })).toBeInTheDocument();

    fireEvent.click(
      within(secondTaskRow as HTMLElement).getByRole("button", {
        name: /分配给当前账号/
      })
    );

    await waitFor(() => {
      expect(secondTaskSelectButton).toHaveTextContent("当前账号");
    });
    expect(screen.getByRole("textbox", { name: "新任务标题" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "添加任务" })).toBeDisabled();
    expect(getTaskSelectButton("task-1")).toBeDisabled();
    expect(getTaskSelectButton("task-2")).toBeDisabled();
    expect(getTaskSelectButton("task-3")).toBeDisabled();
    expect(
      within(secondTaskRow as HTMLElement).getByRole("button", {
        name: /分配给当前账号/
      })
    ).toBeDisabled();
    expect(within(detailPanel).getByRole("heading", { name: "未分配任务一" })).toBeInTheDocument();
    expect(
      within(detailPanel).getByText("未分配", { selector: ".detail-panel__section-value" })
    ).toBeInTheDocument();

    deferredSelfUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-2"],
        cursor: "cursor-8"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    // 2) Assign via right panel directory and keep list + detail in sync immediately.
    fireEvent.click(secondTaskSelectButton);
    await waitFor(() => {
      expect(within(detailPanel).getByRole("heading", { name: "未分配任务二" })).toBeInTheDocument();
    });
    expect(
      within(detailPanel).getByText("当前账号", { selector: ".detail-panel__section-value" })
    ).toBeInTheDocument();

    fireEvent.click(within(detailPanel).getByRole("button", { name: "Mina" }));
    await waitFor(() => {
      expect(within(detailPanel).getByText("Mina", { selector: ".detail-panel__section-value" })).toBeInTheDocument();
      expect(secondTaskSelectButton).toHaveTextContent("Mina");
    });
    expect(within(detailPanel).getByRole("button", { name: "分配给当前账号" })).toBeDisabled();
    expect(within(detailPanel).getByRole("button", { name: "取消分配" })).toBeDisabled();
    expect(within(detailPanel).getByRole("button", { name: "Mina" })).toBeDisabled();

    deferredMinaUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-2"],
        cursor: "cursor-9"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
    expect(within(detailPanel).getByRole("heading", { name: "未分配任务二" })).toBeInTheDocument();
    expect(
      within(detailPanel).getByText("Mina", { selector: ".detail-panel__section-value" })
    ).toBeInTheDocument();
    expect(secondTaskSelectButton).toHaveTextContent("Mina");

    // 3) Under "未分配" filter, assigning the selected task should reselect another visible task.
    const quickFilters = screen.getByRole("group", { name: "快捷筛选" });
    fireEvent.click(within(quickFilters).getByRole("button", { name: /未分配/ }));

    // Assign task-1 away; task-3 should remain visible and get reselected.
    fireEvent.click(getTaskSelectButton("task-1"));
    await waitFor(() => {
      expect(within(detailPanel).getByRole("heading", { name: "未分配任务一" })).toBeInTheDocument();
    });
    fireEvent.click(within(detailPanel).getByRole("button", { name: "分配给当前账号" }));

    await waitFor(() => {
      expect(queryTaskSelectButton("task-1")).not.toBeInTheDocument();
    });
    expect(within(detailPanel).getByRole("heading", { name: "未分配任务三" })).toBeInTheDocument();

    deferredUnassignedUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-10"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
    expect(within(detailPanel).getByRole("heading", { name: "未分配任务三" })).toBeInTheDocument();
  });

  it("keeps the current detail selection stable when an assignment fails in the background", async () => {
    const deferredFailedUpsert = createDeferredResponse<{ ok: boolean; json: () => Promise<unknown> }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-11",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "当前选中任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "后台失败任务",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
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
              clientType: "web-app",
              online: true,
              lastSeenAt: null,
              isCurrent: true,
              sortOrder: 0
            }
          ]
        })
      })
      .mockImplementationOnce(() => deferredFailedUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });
    const secondTaskRow = getTaskRow("task-2");

    fireEvent.click(
      within(secondTaskRow).getByRole("button", {
        name: /分配给当前账号/
      })
    );

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeDisabled();
      expect(getTaskSelectButton("task-2")).toBeDisabled();
    });

    fireEvent.click(getTaskSelectButton("task-2"));
    expect(within(detailPanel).getByRole("heading", { name: "当前选中任务" })).toBeInTheDocument();

    deferredFailedUpsert.reject(new Error("boom"));

    await waitFor(() => {
      expect(screen.getByText("任务同步失败")).toBeInTheDocument();
      expect(getTaskSelectButton("task-2")).toHaveTextContent("未分配");
    });

    expect(within(detailPanel).getByRole("heading", { name: "当前选中任务" })).toBeInTheDocument();
    expect(screen.queryByText("分配更新失败，请重试")).not.toBeInTheDocument();
  });

  it("edits selected task details from the right panel and keeps the list in sync", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-edit",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "待编辑任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    fireEvent.change(within(detailPanel).getByRole("textbox", { name: "任务标题" }), {
      target: { value: "已编辑任务" }
    });
    fireEvent.change(within(detailPanel).getByRole("combobox", { name: "任务优先级" }), {
      target: { value: "S" }
    });
    fireEvent.change(within(detailPanel).getByRole("combobox", { name: "任务状态" }), {
      target: { value: "doing" }
    });
    fireEvent.click(within(detailPanel).getByRole("button", { name: "保存详情" }));

    await waitFor(() => {
      expect(within(detailPanel).getByRole("heading", { name: "已编辑任务" })).toBeInTheDocument();
      expect(getTaskSelectButton("task-1")).toHaveTextContent("已编辑任务");
      expect(getTaskSelectButton("task-1")).toHaveTextContent("优先级 S");
      expect(getTaskSelectButton("task-1")).toHaveTextContent("进行中");
    });
    expect(screen.getByText("正在同步任务详情")).toBeInTheDocument();
    expect(within(detailPanel).getByRole("button", { name: "保存详情" })).toBeDisabled();

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-edit-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");
  });

  it("toggles selected task quick state from the right panel and keeps the list in sync", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-quick",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "快捷操作任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    fireEvent.click(within(detailPanel).getByRole("button", { name: "置顶任务" }));

    await waitFor(() => {
      expect(within(detailPanel).getByText("已置顶")).toBeInTheDocument();
      expect(getTaskSelectButton("task-1")).toHaveTextContent("已置顶");
    });
    expect(screen.getByText("正在同步任务详情")).toBeInTheDocument();
    expect(within(detailPanel).getByRole("button", { name: "取消置顶" })).toBeDisabled();
    expect(within(detailPanel).getByRole("button", { name: "标记告警" })).toBeDisabled();
    expect(within(detailPanel).getByRole("button", { name: "标记完成" })).toBeDisabled();

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-quick-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");
  });

  it("deletes the selected task from the right panel after confirmation", async () => {
    const deferredDelete = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-delete",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "待删除任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "删除后选中任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredDelete.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    fireEvent.click(within(detailPanel).getByRole("button", { name: "删除任务" }));

    await waitFor(() => {
      expect(queryTaskSelectButton("task-1")).not.toBeInTheDocument();
      expect(within(detailPanel).getByRole("heading", { name: "删除后选中任务" })).toBeInTheDocument();
    });
    expect(confirmSpy).toHaveBeenCalledWith("确认删除这条任务？");
    expect(screen.getByText("正在删除任务")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/delete");

    deferredDelete.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-delete-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });

  it("moves the selected task to the top from the right panel", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-move",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "顶部任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "需要前移任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.click(getTaskSelectButton("task-2"));

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    fireEvent.click(within(detailPanel).getByRole("button", { name: "移到顶部" }));

    await waitFor(() => {
      const selectedTaskButton = getTaskList().querySelector(".task-row--selected .task-row__select");

      expect(selectedTaskButton).toBeInstanceOf(HTMLButtonElement);
      expect(selectedTaskButton).toHaveTextContent("需要前移任务");
      expect(getTaskList().querySelector('[role="listitem"]:first-child')).toHaveAttribute("data-task-id", "task-2");
    });
    expect(screen.getByText("正在移动任务")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-2"],
        cursor: "cursor-move-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("opens a Chinese task context menu and toggles pin from the selected row", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-pin",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "右键置顶任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-1"));

    const menu = screen.getByRole("menu", { name: "右键置顶任务 操作菜单" });

    expect(within(menu).getByRole("menuitem", { name: "打开详情" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "置顶任务" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "移到顶部" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "分配给当前账号" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "删除任务" })).toBeInTheDocument();

    fireEvent.click(within(menu).getByRole("menuitem", { name: "置顶任务" }));

    await waitFor(() => {
      expect(screen.queryByRole("menu", { name: "右键置顶任务 操作菜单" })).not.toBeInTheDocument();
      expect(getTaskSelectButton("task-1")).toHaveTextContent("已置顶");
    });
    expect(screen.getByText("正在同步任务详情")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-context-pin-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("moves a task to the top from the task context menu", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-move",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "当前顶部任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "右键前移任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-2"));
    fireEvent.click(
      within(screen.getByRole("menu", { name: "右键前移任务 操作菜单" })).getByRole("menuitem", {
        name: "移到顶部"
      })
    );

    await waitFor(() => {
      expect(getTaskList().querySelector('[role="listitem"]:first-child')).toHaveAttribute("data-task-id", "task-2");
    });
    expect(screen.getByText("正在移动任务")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-2"],
        cursor: "cursor-context-move-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("deletes a task from the task context menu after confirmation", async () => {
    const deferredDelete = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-delete",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "右键删除任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "右键删除后保留任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredDelete.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-1"));
    fireEvent.click(
      within(screen.getByRole("menu", { name: "右键删除任务 操作菜单" })).getByRole("menuitem", {
        name: "删除任务"
      })
    );

    await waitFor(() => {
      expect(queryTaskSelectButton("task-1")).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "右键删除后保留任务" })).toBeInTheDocument();
    });
    expect(confirmSpy).toHaveBeenCalledWith("确认删除这条任务？");
    expect(screen.getByText("正在删除任务")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/delete");

    deferredDelete.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-context-delete-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });

  it("clears task assignment from the task context menu", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-clear-assignee",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "右键取消分配任务",
              priority: "B",
              status: "todo",
              pinned: false,
              sortIndex: 10,
              assigneeId: "user-2",
              assigneeName: "Mina",
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T08:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toHaveTextContent("Mina");
    });

    fireEvent.contextMenu(getTaskRow("task-1"));

    const menu = screen.getByRole("menu", { name: "右键取消分配任务 操作菜单" });

    expect(within(menu).getByRole("menuitem", { name: "取消分配" })).toBeInTheDocument();

    fireEvent.click(within(menu).getByRole("menuitem", { name: "取消分配" }));

    await waitFor(() => {
      expect(screen.queryByRole("menu", { name: "右键取消分配任务 操作菜单" })).not.toBeInTheDocument();
      expect(getTaskSelectButton("task-1")).toHaveTextContent("未分配");
    });
    expect(screen.getByText("正在同步任务分配")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-1"],
        cursor: "cursor-context-clear-assignee-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });
  });

  it("focuses the detail title editor from the task context menu", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-edit-title",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "当前详情任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "右键编辑标题任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-2"));

    const menu = screen.getByRole("menu", { name: "右键编辑标题任务 操作菜单" });

    fireEvent.click(within(menu).getByRole("menuitem", { name: "编辑标题" }));

    await waitFor(() => {
      expect(screen.queryByRole("menu", { name: "右键编辑标题任务 操作菜单" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "右键编辑标题任务" })).toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "任务标题" })).toHaveFocus();
    });
    expect(screen.getByRole("textbox", { name: "任务标题" })).toHaveValue("右键编辑标题任务");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("closes the task context menu with Escape and outside clicks", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-close",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "右键关闭任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-1"));
    expect(screen.getByRole("menu", { name: "右键关闭任务 操作菜单" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "右键关闭任务 操作菜单" })).not.toBeInTheDocument();

    fireEvent.contextMenu(getTaskRow("task-1"));
    expect(screen.getByRole("menu", { name: "右键关闭任务 操作菜单" })).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "右键关闭任务 操作菜单" })).not.toBeInTheDocument();
  });

  it("keeps only one task context menu open when switching rows", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-context-switch",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "第一条右键任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "第二条右键任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.contextMenu(getTaskRow("task-1"));
    expect(screen.getByRole("menu", { name: "第一条右键任务 操作菜单" })).toBeInTheDocument();

    fireEvent.contextMenu(getTaskRow("task-2"));

    expect(screen.queryByRole("menu", { name: "第一条右键任务 操作菜单" })).not.toBeInTheDocument();
    expect(screen.getByRole("menu", { name: "第二条右键任务 操作菜单" })).toBeInTheDocument();
  });

  it("focuses the task composer with the N shortcut outside editable fields", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-shortcut-new",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "快捷键新建基准任务",
              priority: "B",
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
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const composerInput = screen.getByRole("textbox", { name: "新任务标题" });

    fireEvent.keyDown(window, { key: "n" });

    expect(composerInput).toHaveFocus();

    const searchInput = screen.getByRole("searchbox", { name: "搜索任务" });
    searchInput.focus();

    fireEvent.keyDown(searchInput, { key: "n" });

    expect(searchInput).toHaveFocus();
  });

  it("deletes the selected task with the Delete shortcut outside editable fields", async () => {
    const deferredDelete = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-shortcut-delete",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "保留任务",
              priority: "B",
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
            {
              id: "task-2",
              workspaceId: "ws-web",
              title: "快捷键删除任务",
              priority: "A",
              status: "doing",
              pinned: false,
              sortIndex: 20,
              assigneeId: null,
              assigneeName: null,
              versionId: null,
              versionName: null,
              attachmentCount: 0,
              hasAlert: false,
              updatedAt: "2026-05-15T07:00:00.000Z"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredDelete.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    fireEvent.click(getTaskSelectButton("task-2"));
    fireEvent.keyDown(window, { key: "Delete" });

    await waitFor(() => {
      expect(queryTaskSelectButton("task-2")).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "保留任务" })).toBeInTheDocument();
    });

    expect(confirmSpy).toHaveBeenCalledWith("确认删除这条任务？");
    expect(screen.getByText("正在删除任务")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/delete");

    deferredDelete.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-2"],
        cursor: "cursor-shortcut-delete-2"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });

  it("creates a new task from the list header and shows sync feedback", async () => {
    const deferredUpsert = createDeferredResponse<{
      ok: boolean;
      json: () => Promise<{
        accepted: string[];
        cursor: string;
      }>;
    }>();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-5",
          tasks: [
            {
              id: "task-1",
              workspaceId: "ws-web",
              title: "检查浏览器筛选",
              priority: "A",
              status: "doing",
              pinned: true,
              sortIndex: 10,
              assigneeId: "user-1",
              assigneeName: "Alex",
              versionId: "v1",
              versionName: "发布看板",
              attachmentCount: 2,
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
          targets: []
        })
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByRole("textbox", { name: "新任务标题" }), {
      target: { value: "整理同步反馈" }
    });
    fireEvent.click(screen.getByRole("button", { name: "添加任务" }));

    await waitFor(() => {
      const selectedTaskButton = getTaskList().querySelector(".task-row--selected .task-row__select");

      expect(selectedTaskButton).toBeInstanceOf(HTMLButtonElement);
      expect(selectedTaskButton).toHaveTextContent("整理同步反馈");
    });

    expect(
      screen.getByRole("heading", { name: "整理同步反馈" })
    ).toBeInTheDocument();
    expect(screen.getByText("正在保存任务草稿")).toBeInTheDocument();

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-new"],
        cursor: "cursor-6"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("任务已同步到云端")).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2]?.[0]).toContain("/api/v1/sync/upsert");
  });
});
