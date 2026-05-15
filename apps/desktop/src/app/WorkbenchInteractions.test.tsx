import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderAppShell() {
  vi.resetModules();
  const { AppShell } = await import("./AppShell");
  render(<AppShell />);
}

describe("Workbench interactions", () => {
  it("shows the status hover panel from the workspace corner", async () => {
    await renderAppShell();

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "工作区上下文" })
    );

    expect(screen.getByText("待同步变更")).toBeInTheDocument();
    expect(screen.getByText("上次同步")).toBeInTheDocument();
  });

  it("focuses quick entry when the user presses N outside edit mode", async () => {
    await renderAppShell();

    fireEvent.keyDown(window, { key: "n" });

    expect(screen.getByLabelText("快速录入")).toHaveFocus();
  });

  it("opens the assignment popover and updates the row after choosing a target", async () => {
    const remoteTasks = [
      {
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "交付高密度工作台外壳",
        priority: "S",
        status: "doing",
        pinned: true,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "当前账号",
        versionId: "v1-0",
        versionName: "v1.0",
        attachmentCount: 2,
        hasAlert: false,
        updatedAt: "2026-05-14T10:00:00.000Z"
      }
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/v1/assignment-targets/ws-desktop")) {
          return {
            ok: true,
            json: async () => ({
              workspaceId: "ws-desktop",
              targets: [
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
              ]
            })
          };
        }

        if (url.endsWith("/api/v1/sync/upsert")) {
          const body = JSON.parse(String(init?.body)) as {
            messages: Array<{ entityId: string; payload: { assigneeId: string | null; assigneeName: string | null } }>;
          };
          const message = body.messages[0];

          remoteTasks.splice(
            0,
            remoteTasks.length,
            ...remoteTasks.map((task) =>
              task.id === message?.entityId
                ? {
                    ...task,
                    assigneeId: message.payload.assigneeId,
                    assigneeName: message.payload.assigneeName
                  }
                : task
            )
          );

          return {
            ok: true,
            json: async () => ({
              workspaceId: "ws-desktop",
              accepted: message ? [message.entityId] : [],
              cursor: "ws-desktop:2"
            })
          };
        }

        if (url.endsWith("/api/v1/sync/snapshot/ws-desktop")) {
          return {
            ok: true,
            json: async () => ({
              workspaceId: "ws-desktop",
              cursor: "ws-desktop:1",
              tasks: remoteTasks
            })
          };
        }

        throw new Error(`unexpected fetch: ${url}`);
      })
    );

    await renderAppShell();

    await screen.findByDisplayValue("交付高密度工作台外壳");

    fireEvent.click(await screen.findByRole("button", { name: "分配任务" }));

    const popover = await screen.findByRole("dialog", { name: "分配任务" });
    fireEvent.click(await within(popover).findByRole("button", { name: "Mina" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "分配任务" })).not.toBeInTheDocument();
    });

    const selectedRow = screen
      .getByDisplayValue("交付高密度工作台外壳")
      .closest("article");
    expect(selectedRow).not.toBeNull();
    expect(within(selectedRow as HTMLElement).getByText("Mina")).toBeInTheDocument();
  });
});
