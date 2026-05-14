import { render, screen, within } from "@testing-library/react";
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
      screen.getByRole("radiogroup", { name: "Quick filters" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /All tasks/i })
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
      await screen.findByRole("heading", { name: "Review browser filters" })
    ).toBeInTheDocument();
    expect(await within(versionsRegion).findByText("Launch Board")).toBeInTheDocument();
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
});
