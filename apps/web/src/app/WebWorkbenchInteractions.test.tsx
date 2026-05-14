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

function createDeferredResponse<T>() {
  let resolvePromise: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve;
  });

  return {
    promise,
    resolve: resolvePromise
  };
}

describe("WebWorkbench interactions", () => {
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

  it("updates the detail panel when a task is selected", async () => {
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
            hasAlert: true,
            updatedAt: "2026-05-13T08:00:00.000Z"
          }
        ]
      })
    });

    render(<WebWorkbench />);

    const detailPanel = screen.getByRole("complementary", { name: "Task details" });
    await screen.findByRole("button", { name: /Review browser filters/i });

    expect(within(detailPanel).getByRole("heading", { name: "Review browser filters" })).toBeInTheDocument();
    expect(within(detailPanel).getByText("Alex")).toBeInTheDocument();
    expect(within(detailPanel).getByText("2 linked files")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Ops review cleanup/i }));

    await waitFor(() => {
      expect(
        within(detailPanel).getByRole("heading", { name: "Ops review cleanup" })
      ).toBeInTheDocument();
    });

    expect(within(detailPanel).getByText("Mina")).toBeInTheDocument();
    expect(within(detailPanel).getByText("No attachments synced yet")).toBeInTheDocument();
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
      })
      .mockImplementationOnce(() => deferredUpsert.promise);

    render(<WebWorkbench />);

    await screen.findByRole("button", { name: /Review browser filters/i });

    fireEvent.change(screen.getByRole("textbox", { name: "New task title" }), {
      target: { value: "Document sync feedback" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Document sync feedback/i })
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole("heading", { name: "Document sync feedback" })
    ).toBeInTheDocument();
    expect(screen.getByText("Saving task draft")).toBeInTheDocument();

    deferredUpsert.resolve({
      ok: true,
      json: async () => ({
        accepted: ["task-new"],
        cursor: "cursor-6"
      })
    });

    await waitFor(() => {
      expect(screen.getByText("Task synced to cloud")).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toContain("/api/v1/sync/upsert");
  });
});
