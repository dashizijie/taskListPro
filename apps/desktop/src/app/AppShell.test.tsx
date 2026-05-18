import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  const remoteTasks = [
    {
      id: "task-default",
      workspaceId: "ws-desktop",
      title: "默认桌面任务",
      priority: "S",
      status: "doing",
      pinned: false,
      sortIndex: 10,
      assigneeId: "me",
      assigneeName: "当前账号",
      versionId: "v1-0",
      versionName: "v1.0",
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-14T10:00:00.000Z"
    }
  ];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith("/api/v1/sync/snapshot/ws-desktop")) {
        return {
          ok: true,
          json: async () => ({
            workspaceId: "ws-desktop",
            cursor: "ws-desktop:test",
            tasks: remoteTasks
          })
        };
      }

      if (url.endsWith("/api/v1/sync/upsert")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          messages?: Array<{ entityId: string; payload: (typeof remoteTasks)[number] }>;
          workspaceId?: string;
        };
        const messages = body.messages ?? [];

        for (const message of messages) {
          const currentIndex = remoteTasks.findIndex((task) => task.id === message.entityId);

          if (currentIndex >= 0) {
            remoteTasks[currentIndex] = message.payload;
          } else {
            remoteTasks.unshift(message.payload);
          }
        }

        return {
          ok: true,
          json: async () => ({
            workspaceId: body.workspaceId ?? "ws-desktop",
            accepted: messages.map((message) => message.entityId),
            cursor: "ws-desktop:test"
          })
        };
      }

      if (url.endsWith("/api/v1/assignment-targets/ws-desktop")) {
        return {
          ok: true,
          json: async () => ({
            workspaceId: "ws-desktop",
            targets: []
          })
        };
      }

      if (url.includes("/api/v1/workspaces/ws-desktop/tasks/")) {
        return {
          ok: true,
          json: async () => ({
            workspaceId: "ws-desktop",
            taskId: url.split("/tasks/")[1]?.split("/")[0] ?? "task-unknown",
            attachments: []
          })
        };
      }

      throw new Error(`unexpected fetch: ${url}`);
    })
  );
});

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.unstubAllGlobals();
});

async function renderAppShell() {
  const { AppShell } = await import("./AppShell");
  render(<AppShell />);
}

async function createTaskAndOpenDetails(title: string) {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  const titleInput = screen.getByDisplayValue("默认桌面任务");
  const selectedRow = titleInput.closest("article");

  expect(selectedRow).not.toBeNull();

  fireEvent.click(selectedRow as HTMLElement);
  fireEvent.click(screen.getByRole("button", { name: "添加附件" }));
}

describe("AppShell", () => {
  it("renders the top-level workbench controls and a runtime sync label", async () => {
    await renderAppShell();

    expect(
      screen.getByRole("button", { name: "工作区上下文" })
    ).toBeInTheDocument();
    expect(screen.getByText("连接中")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("输入任务标题，按 Enter 创建")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "只看我的任务" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "按版本筛选" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "搜索任务" })
    ).toBeInTheDocument();
  });

  it("opens the version menu only after the filter button is clicked", async () => {
    await renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));

    expect(screen.getByRole("menu", { name: "版本筛选" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "全部版本" })).toBeInTheDocument();
  });

  it("closes the version menu after a version option is selected", async () => {
    await renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "v1.0" }));

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "按版本筛选" })).toHaveTextContent("v1.0");
  });

  it("closes the version menu with Escape", async () => {
    await renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
  });

  it("closes the version menu when clicking outside it", async () => {
    await renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
  });

  it.skip("closes the task details dialog with Escape", async () => {
    await renderAppShell();

    await createTaskAndOpenDetails("验证详情快捷关闭");

    expect(screen.getByRole("dialog", { name: "任务详情" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "任务详情" })).not.toBeInTheDocument();
  });

  it.skip("does not focus quick entry with N while the task details dialog is open", async () => {
    await renderAppShell();

    await createTaskAndOpenDetails("验证详情打开时禁用快捷键");

    expect(screen.getByRole("dialog", { name: "任务详情" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "n" });

    expect(screen.getByLabelText("快速录入")).not.toHaveFocus();
  });
});
