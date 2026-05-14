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
            title: "Review browser filters",
            priority: "A",
            status: "doing",
            pinned: true,
            sortIndex: 10,
            assigneeId: "user-1",
            assigneeName: "Alex",
            versionId: "v1",
            versionName: "Launch Board",
            attachmentCount: 2,
            hasAlert: false,
            updatedAt: "2026-05-14T08:00:00.000Z"
          }
        ]
      })
    });

    render(<WebWorkbench />);

    const banner = screen.getByRole("banner", { name: "Web task workbench" });
    expect(banner).toBeInTheDocument();
    expect(
      within(banner).getByRole("heading", { name: "Web task workbench" })
    ).toBeInTheDocument();
    expect(
      within(banner).queryByRole("button", { name: "New draft" })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("checkbox", { name: "Only my tasks" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "Search tasks" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Quick filters" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /All tasks/i })
    ).toBeInTheDocument();
    const versionsRegion = screen.getByRole("region", { name: "Versions" });
    expect(
      within(versionsRegion).getByText("All versions")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Task filters" })
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Task list" })).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Task details" })
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("button", { name: /Review browser filters/i })
    ).toBeInTheDocument();
    expect(await within(versionsRegion).findByText("Launch Board")).toBeInTheDocument();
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
            title: "Review browser filters",
            priority: "A",
            status: "doing",
            pinned: true,
            sortIndex: 10,
            assigneeId: "user-1",
            assigneeName: "Alex",
            versionId: "v1",
            versionName: "Launch Board",
            attachmentCount: 2,
            hasAlert: false,
            updatedAt: "2026-05-14T08:00:00.000Z"
          },
          {
            id: "task-2",
            workspaceId: "ws-web",
            title: "Ops review cleanup",
            priority: "B",
            status: "todo",
            pinned: false,
            sortIndex: 20,
            assigneeId: "user-2",
            assigneeName: "Mina",
            versionId: "v2",
            versionName: "Ops Review",
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-13T08:00:00.000Z"
          }
        ]
      })
    });

    render(<WebWorkbench />);

    expect(
      await screen.findByRole("button", { name: /Review browser filters/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Ops review cleanup/i })
    ).toBeInTheDocument();

    const quickFilters = screen.getByRole("group", { name: "Quick filters" });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /Pinned/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Review browser filters/i })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Ops review cleanup/i })
      ).not.toBeInTheDocument();
    });

    fireEvent.click(within(quickFilters).getByRole("button", { name: /All tasks/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Ops review cleanup/i })
      ).toBeInTheDocument();
    });

    const versionsRegion = screen.getByRole("region", { name: "Versions" });

    fireEvent.click(within(versionsRegion).getByText("Ops Review"));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Ops review cleanup/i })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Review browser filters/i })
      ).not.toBeInTheDocument();
    });

    fireEvent.click(within(versionsRegion).getByText("All versions"));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Review browser filters/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Ops review cleanup/i })
      ).toBeInTheDocument();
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
      within(container).getByRole("banner", { name: "Web task workbench" })
    ).toBeInTheDocument();
    expect(
      within(container).getByRole("region", { name: "Task list" })
    ).toBeInTheDocument();
  });

  it("resolves the shared core package import at runtime", () => {
    expect(
      filterTasks(
        [
          {
            id: "task-1",
            workspaceId: "ws-web",
            title: "Review browser filters",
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
          search: "browser",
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
            title: "Review browser filters",
            priority: "A",
            status: "doing",
            pinned: true,
            sortIndex: 10,
            assigneeId: "user-1",
            assigneeName: "Alex",
            versionId: "v1",
            versionName: "Launch Board",
            attachmentCount: 2,
            hasAlert: false,
            updatedAt: "2026-05-14T08:00:00.000Z"
          },
          {
            id: "task-2",
            workspaceId: "ws-web",
            title: "Ops review cleanup",
            priority: "B",
            status: "todo",
            pinned: false,
            sortIndex: 20,
            assigneeId: "user-2",
            assigneeName: "Mina",
            versionId: "v2",
            versionName: "Ops Review",
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-13T08:00:00.000Z"
          }
        ]
      })
    });

    render(<WebWorkbench />);

    const firstTask = await screen.findByRole("button", {
      name: /Review browser filters/i
    });
    const secondTask = screen.getByRole("button", { name: /Ops review cleanup/i });

    await waitFor(() => {
      expect(firstTask).toHaveAttribute("aria-current", "true");
      expect(secondTask).not.toHaveAttribute("aria-current");
    });

    fireEvent.click(secondTask);

    await waitFor(() => {
      expect(firstTask).not.toHaveAttribute("aria-current");
      expect(secondTask).toHaveAttribute("aria-current", "true");
    });

    const detailPanel = screen.getByRole("complementary", { name: "Task details" });

    expect(
      within(detailPanel).getByRole("heading", { name: "Ops review cleanup" })
    ).toBeInTheDocument();
    expect(within(detailPanel).getByText("Mina")).toBeInTheDocument();
    expect(
      screen.queryByText("Select a task to inspect its latest browser-ready summary.")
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
            title: "Review browser filters",
            priority: "A",
            status: "doing",
            pinned: true,
            sortIndex: 10,
            assigneeId: "user-1",
            assigneeName: "Alex",
            versionId: "v1",
            versionName: "Launch Board",
            attachmentCount: 2,
            hasAlert: false,
            updatedAt: "2026-05-14T08:00:00.000Z"
          },
          {
            id: "task-2",
            workspaceId: "ws-web",
            title: "Ops review cleanup",
            priority: "B",
            status: "todo",
            pinned: false,
            sortIndex: 20,
            assigneeId: "user-2",
            assigneeName: "Mina",
            versionId: "v2",
            versionName: "Ops Review",
            attachmentCount: 0,
            hasAlert: false,
            updatedAt: "2026-05-13T08:00:00.000Z"
          }
        ]
      })
    });

    render(<WebWorkbench />);

    await screen.findByRole("button", { name: /Review browser filters/i });

    const firstTask = screen.getByRole("button", { name: /Review browser filters/i });
    const secondTask = screen.getByRole("button", { name: /Ops review cleanup/i });

    fireEvent.click(secondTask);

    await waitFor(() => {
      expect(secondTask).toHaveAttribute("aria-current", "true");
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    const versionsRegion = screen.getByRole("region", { name: "Versions" });
    fireEvent.click(within(versionsRegion).getByText("Launch Board"));

    const detailPanel = screen.getByRole("complementary", { name: "Task details" });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Ops review cleanup/i })
      ).not.toBeInTheDocument();
      expect(firstTask).not.toHaveAttribute("aria-current");
    });

    expect(
      within(detailPanel).getByRole("heading", { name: "Ops review cleanup" })
    ).toBeInTheDocument();
  });
});
