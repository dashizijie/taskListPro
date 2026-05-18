import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TaskAttachment } from "@tasklist/core";

import { TaskDetailDrawer } from "./TaskDetailDrawer";

describe("TaskDetailDrawer", () => {
  it("renders attachment, assignment, version, and sync sections for the selected task", () => {
    render(
      <TaskDetailDrawer
        isOpen
        task={{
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
        }}
        onClose={() => {}}
      />
    );

    expect(
      screen.getByRole("dialog", { name: "任务详情" })
    ).toBeInTheDocument();
    expect(screen.getByText("附件")).toBeInTheDocument();
    expect(screen.getByText("分配")).toBeInTheDocument();
    expect(screen.getByText("版本")).toBeInTheDocument();
    expect(screen.getByText("同步状态")).toBeInTheDocument();
  });

  it("shows synced cloud attachments with preview and download links", () => {
    render(
      <TaskDetailDrawer
        isOpen
        task={createTask({ attachmentCount: 1 })}
        attachments={[createAttachment()]}
        attachmentState="ready"
        onClose={() => {}}
      />
    );

    expect(screen.getByText("需求说明.md")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "预览 需求说明.md" })).toHaveAttribute(
      "href",
      "/preview"
    );
    expect(screen.getByRole("link", { name: "下载 需求说明.md" })).toHaveAttribute(
      "href",
      "/download"
    );
  });

  it("shows attachment loading and error states", () => {
    const { rerender } = render(
      <TaskDetailDrawer
        isOpen
        task={createTask({ attachmentCount: 1 })}
        attachmentState="loading"
        onClose={() => {}}
      />
    );

    expect(screen.getByText("正在加载附件列表")).toBeInTheDocument();

    rerender(
      <TaskDetailDrawer
        isOpen
        task={createTask({ attachmentCount: 1 })}
        attachmentMessage="附件列表暂不可用"
        attachmentState="error"
        onClose={() => {}}
      />
    );

    expect(screen.getByText("附件列表暂不可用")).toBeInTheDocument();
  });

  it("renders historical self-assignee display names as the neutral current account label", () => {
    render(
      <TaskDetailDrawer
        isOpen
        task={{
          id: "task-2",
          workspaceId: "ws-desktop",
          title: "兼容渲染自我分配",
          priority: "C",
          status: "todo",
          pinned: false,
          sortIndex: 0,
          assigneeId: "me",
          assigneeName: "我",
          versionId: null,
          versionName: null,
          attachmentCount: 0,
          hasAlert: false,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }}
        onClose={() => {}}
      />
    );

    expect(screen.getByText("当前账号")).toBeInTheDocument();
  });

  it("calls onClose when the header close button is clicked", () => {
    const handleClose = vi.fn();

    render(
      <TaskDetailDrawer
        isOpen
        task={{
          id: "task-3",
          workspaceId: "ws-desktop",
          title: "关闭详情面板",
          priority: "B",
          status: "todo",
          pinned: false,
          sortIndex: 0,
          assigneeId: null,
          assigneeName: null,
          versionId: null,
          versionName: null,
          attachmentCount: 1,
          hasAlert: true,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }}
        onClose={handleClose}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "任务详情" });

    fireEvent.click(
      within(dialog).getByRole("button", { name: "关闭任务详情" })
    );

    expect(handleClose).toHaveBeenCalledOnce();
  });

  it("moves focus to the close button when opened", () => {
    render(
      <TaskDetailDrawer
        isOpen
        task={{
          id: "task-4",
          workspaceId: "ws-desktop",
          title: "聚焦详情关闭按钮",
          priority: "A",
          status: "doing",
          pinned: false,
          sortIndex: 0,
          assigneeId: "me",
          assigneeName: "当前账号",
          versionId: null,
          versionName: null,
          attachmentCount: 0,
          hasAlert: false,
          updatedAt: "2026-05-14T10:00:00.000Z"
        }}
        onClose={() => {}}
      />
    );

    expect(
      screen.getByRole("button", { name: "关闭任务详情" })
    ).toHaveFocus();
  });
});

function createTask(overrides = {}) {
  return {
    id: "task-1",
    workspaceId: "ws-desktop",
    title: "交付高密度工作台外壳",
    priority: "S" as const,
    status: "doing" as const,
    pinned: true,
    sortIndex: 10,
    assigneeId: "me",
    assigneeName: "当前账号",
    versionId: "v1-0",
    versionName: "v1.0",
    attachmentCount: 2,
    hasAlert: false,
    updatedAt: "2026-05-14T10:00:00.000Z",
    ...overrides
  };
}

function createAttachment(overrides?: Partial<TaskAttachment>): TaskAttachment {
  return {
    id: "attachment-1",
    workspaceId: "ws-desktop",
    taskId: "task-1",
    name: "需求说明.md",
    fileName: "需求说明.md",
    mimeType: "text/markdown",
    size: 42,
    available: true,
    sourceType: "cloud",
    storageId: "cloud:ws-desktop:task-1:attachment-1",
    previewUrl: "/preview",
    downloadUrl: "/download",
    checksum: null,
    createdAt: "2026-05-18T08:00:00.000Z",
    updatedAt: "2026-05-18T08:00:00.000Z",
    deletedAt: null,
    ...overrides
  };
}
