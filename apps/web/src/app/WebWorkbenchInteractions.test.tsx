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
    });

    render(<WebWorkbench />);

    const detailPanel = screen.getByRole("complementary", { name: "任务详情" });
    await screen.findByRole("button", { name: /检查浏览器筛选/i });

    expect(within(detailPanel).getByRole("heading", { name: "检查浏览器筛选" })).toBeInTheDocument();
    expect(within(detailPanel).getByText("当前账号")).toBeInTheDocument();
    expect(within(detailPanel).getByText("2 个已关联文件")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /整理运维评审/i }));

    await waitFor(() => {
      expect(
        within(detailPanel).getByRole("heading", { name: "整理运维评审" })
      ).toBeInTheDocument();
    });

    expect(within(detailPanel).getByText("Mina")).toBeInTheDocument();
    expect(within(detailPanel).getByText("尚未同步任何附件")).toBeInTheDocument();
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

    await screen.findByRole("button", { name: /检查浏览器筛选/i });

    fireEvent.change(screen.getByRole("textbox", { name: "新任务标题" }), {
      target: { value: "整理同步反馈" }
    });
    fireEvent.click(screen.getByRole("button", { name: "添加任务" }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /整理同步反馈/i })
      ).toBeInTheDocument();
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
