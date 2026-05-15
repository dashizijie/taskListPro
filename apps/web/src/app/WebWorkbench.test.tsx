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

describe("WebWorkbench", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    localStorage.clear();
  });

  it("renders the browser workbench, sidebar controls, and fetched tasks", async () => {
    fetchMock.mockResolvedValue({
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

    expect(
      await screen.findByRole("button", { name: /检查浏览器筛选/i })
    ).toBeInTheDocument();
    expect(await within(versionsRegion).findByText("发布看板")).toBeInTheDocument();
  });

  it("filters the task list through quick filters and version controls", async () => {
    fetchMock.mockResolvedValue({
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
    });

    render(<WebWorkbench />);

    expect(
      await screen.findByRole("button", { name: /检查浏览器筛选/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /整理运维评审/i })
    ).toBeInTheDocument();

    const quickFilters = screen.getByRole("group", { name: "快捷筛选" });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /已置顶/ }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /检查浏览器筛选/i })).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /整理运维评审/i })
      ).not.toBeInTheDocument();
    });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /全部任务/ }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /整理运维评审/i })).toBeInTheDocument();
    });

    const versionsRegion = screen.getByRole("region", { name: "版本" });

    fireEvent.click(within(versionsRegion).getByText("运维评审"));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /整理运维评审/i })).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /检查浏览器筛选/i })
      ).not.toBeInTheDocument();
    });

    fireEvent.click(within(versionsRegion).getByText("全部版本"));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /检查浏览器筛选/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /整理运维评审/i })).toBeInTheDocument();
    });
  });

  it("is rendered by App", () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaceId: "ws-web",
        cursor: "cursor-1",
        tasks: []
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

  it("selects a task and preserves the empty detail rail copy", async () => {
    fetchMock.mockResolvedValue({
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
    });

    render(<WebWorkbench />);

    const firstTask = await screen.findByRole("button", {
      name: /检查浏览器筛选/i
    });
    const secondTask = screen.getByRole("button", { name: /整理运维评审/i });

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
    fetchMock.mockResolvedValue({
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
    });

    render(<WebWorkbench />);

    await screen.findByRole("button", { name: /检查浏览器筛选/i });

    const firstTask = screen.getByRole("button", { name: /检查浏览器筛选/i });
    const secondTask = screen.getByRole("button", { name: /整理运维评审/i });

    fireEvent.click(secondTask);

    await waitFor(() => {
      expect(secondTask).toHaveAttribute("aria-current", "true");
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    const versionsRegion = screen.getByRole("region", { name: "版本" });
    fireEvent.click(within(versionsRegion).getByText("发布看板"));

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /整理运维评审/i })
      ).not.toBeInTheDocument();
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    expect(
      within(detailPanel).getByRole("heading", { name: "整理运维评审" })
    ).toBeInTheDocument();
  });
});
