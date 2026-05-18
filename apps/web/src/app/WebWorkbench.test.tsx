import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { WebWorkbench } from "./WebWorkbench";
import { filterTasks } from "@tasklist/core";

const {
  createTaskAttachmentMock,
  deleteTaskAttachmentMock,
  fetchTaskAttachmentsMock
} = vi.hoisted(() => ({
  createTaskAttachmentMock: vi.fn(),
  deleteTaskAttachmentMock: vi.fn(),
  fetchTaskAttachmentsMock: vi.fn()
}));

vi.mock("../lib/attachmentClient", () => ({
  createTaskAttachment: createTaskAttachmentMock,
  deleteTaskAttachment: deleteTaskAttachmentMock,
  fetchTaskAttachments: fetchTaskAttachmentsMock
}));

function getTaskList() {
  return screen.getByRole("list", { name: "筛选后的任务" });
}

function getTaskSelectButton(taskId: string) {
  const button = getTaskList().querySelector(`[data-task-id="${taskId}"] .task-row__select`);

  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`Task select button not found for ${taskId}`);
  }

  return button;
}

function queryTaskSelectButton(taskId: string) {
  const button = getTaskList().querySelector(`[data-task-id="${taskId}"] .task-row__select`);
  return button instanceof HTMLButtonElement ? button : null;
}

describe("WebWorkbench", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchTaskAttachmentsMock.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    createTaskAttachmentMock.mockReset();
    deleteTaskAttachmentMock.mockReset();
    fetchTaskAttachmentsMock.mockReset();
    localStorage.clear();
  });

  it("renders the browser workbench, sidebar controls, and fetched tasks", async () => {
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
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          role: "admin"
        })
      });

    render(<WebWorkbench />);

    const banner = screen.getByRole("banner", { name: "浏览器任务工作台" });
    expect(banner).toBeInTheDocument();
    expect(
      within(banner).getByRole("heading", { name: "浏览器任务台" })
    ).toBeInTheDocument();
    expect(
      within(banner).queryByRole("button", { name: "New draft" })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("checkbox", { name: "只看我的任务" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "搜索任务" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "快捷筛选" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /全部任务/ })
    ).toBeInTheDocument();
    const versionsRegion = screen.getByRole("region", { name: "版本" });
    expect(
      within(versionsRegion).getByText("全部版本")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "任务筛选" })
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "任务列表" })).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "任务详情" })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });
    expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    expect(await within(versionsRegion).findByText("发布看板")).toBeInTheDocument();
  });

  it("filters the task list through quick filters and version controls", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-2",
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
              hasAlert: false,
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
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          role: "admin"
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });
    expect(getTaskSelectButton("task-2")).toBeInTheDocument();

    const quickFilters = screen.getByRole("group", { name: "快捷筛选" });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /已置顶/ }));

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
      expect(queryTaskSelectButton("task-2")).not.toBeInTheDocument();
    });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /全部任务/ }));

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });

    const versionsRegion = screen.getByRole("region", { name: "版本" });

    fireEvent.click(within(versionsRegion).getByText("运维评审"));

    await waitFor(() => {
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
      expect(queryTaskSelectButton("task-1")).not.toBeInTheDocument();
    });

    fireEvent.click(within(versionsRegion).getByText("全部版本"));

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
      expect(getTaskSelectButton("task-2")).toBeInTheDocument();
    });
  });

  it("is rendered by App", () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-1",
          tasks: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          targets: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          role: "admin"
        })
      });

    const { container } = render(<App />);

    expect(
      within(container).getByRole("banner", { name: "浏览器任务工作台" })
    ).toBeInTheDocument();
    expect(
      within(container).getByRole("region", { name: "任务列表" })
    ).toBeInTheDocument();
  });

  it("resolves the shared core package import at runtime", () => {
    expect(
      filterTasks(
        [
          {
            id: "task-1",
            workspaceId: "ws-web",
            title: "检查浏览器筛选",
            priority: "A",
            status: "doing",
            pinned: false,
            sortIndex: 10,
            assigneeId: "user-1",
            assigneeName: "Alex",
            versionId: null,
            versionName: null,
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-14T08:00:00.000Z"
          }
        ],
        {
          onlyMine: true,
          search: "浏览器",
          versionId: null,
          currentAssigneeId: "user-1"
        }
      )
    ).toHaveLength(1);
  });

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

    fireEvent.click(within(banner).getByRole("button", { name: "工作区管理" }));

    expect(screen.getByRole("dialog", { name: "工作区" })).toBeInTheDocument();
    expect(screen.getByLabelText("新增版本名称")).toBeInTheDocument();
  });

  it("lets member role open the workspace drawer with read-only management", async () => {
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

    const workspaceButton = within(banner).getByRole("button", { name: "工作区管理" });
    expect(workspaceButton).toBeEnabled();

    fireEvent.click(workspaceButton);

    expect(screen.getByRole("dialog", { name: "工作区" })).toBeInTheDocument();
    expect(
      screen.getByText("只有创建该工作区的管理员可以管理工作区和版本。")
    ).toBeInTheDocument();
  });

  it("keeps the drawer open and shows feedback when workspace creation fails", async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/v1/sync/snapshot/ws-web")) {
        return {
          ok: true,
          json: async () => ({ workspaceId: "ws-web", cursor: "cursor-1", tasks: [] })
        };
      }

      if (url.endsWith("/api/v1/assignment-targets/ws-web")) {
        return {
          ok: true,
          json: async () => ({ workspaceId: "ws-web", targets: [] })
        };
      }

      if (url.endsWith("/api/v1/workspace-role/ws-web")) {
        return {
          ok: true,
          json: async () => ({ workspaceId: "ws-web", role: "member" })
        };
      }

      if (url.endsWith("/api/v1/workspaces") && init?.method === "POST") {
        throw new Error("cloud offline");
      }

      if (url.endsWith("/api/v1/workspaces")) {
        return {
          ok: true,
          json: async () => ({ workspaces: [] })
        };
      }

      if (url.endsWith("/api/v1/workspaces/ws-web/versions")) {
        return {
          ok: true,
          json: async () => ({ workspaceId: "ws-web", versions: [] })
        };
      }

      throw new Error(`Unexpected request: ${url}`);
    });

    render(<WebWorkbench />);

    fireEvent.click(await screen.findByRole("button", { name: "工作区管理" }));
    fireEvent.change(screen.getByLabelText("新工作区名称"), {
      target: { value: "移动端筹备" }
    });
    fireEvent.change(screen.getByLabelText("创建者姓名"), {
      target: { value: "晴子" }
    });
    fireEvent.click(screen.getByRole("button", { name: "创建并进入" }));

    await waitFor(() => {
      expect(
        screen.getByText("创建失败，请确认 Cloud 服务已启动后重试。")
      ).toBeInTheDocument();
    });

    expect(screen.getByRole("dialog", { name: "工作区" })).toBeInTheDocument();
  });

  it("selects a task and preserves the empty detail rail copy", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          cursor: "cursor-3",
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
              hasAlert: false,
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
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          role: "admin"
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const firstTask = getTaskSelectButton("task-1");
    const secondTask = getTaskSelectButton("task-2");

    await waitFor(() => {
      expect(firstTask).toHaveAttribute("aria-current", "true");
      expect(secondTask).not.toHaveAttribute("aria-current");
    });

    fireEvent.click(secondTask);

    await waitFor(() => {
      expect(firstTask).not.toHaveAttribute("aria-current");
      expect(secondTask).toHaveAttribute("aria-current", "true");
    });

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    expect(
      within(detailPanel).getByRole("heading", { name: "整理运维评审" })
    ).toBeInTheDocument();
    expect(within(detailPanel).getByText("Mina")).toBeInTheDocument();
    expect(
      screen.queryByText("选中一条任务后，可在这里查看它的最新摘要。")
    ).not.toBeInTheDocument();
  });

  it("preserves selection when filters hide the selected task", async () => {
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
              assigneeName: "Alex",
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
              hasAlert: false,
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
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          workspaceId: "ws-web",
          role: "admin"
        })
      });

    render(<WebWorkbench />);

    await waitFor(() => {
      expect(getTaskSelectButton("task-1")).toBeInTheDocument();
    });

    const firstTask = getTaskSelectButton("task-1");
    const secondTask = getTaskSelectButton("task-2");

    fireEvent.click(secondTask);

    await waitFor(() => {
      expect(secondTask).toHaveAttribute("aria-current", "true");
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    const versionsRegion = screen.getByRole("region", { name: "版本" });
    fireEvent.click(within(versionsRegion).getByText("发布看板"));

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    await waitFor(() => {
      expect(queryTaskSelectButton("task-2")).not.toBeInTheDocument();
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    expect(
      within(detailPanel).getByRole("heading", { name: "整理运维评审" })
    ).toBeInTheDocument();
  });
});
