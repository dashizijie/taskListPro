import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
      screen.getByRole("complementary", { name: "任务详情" })
    ).toBeInTheDocument();
    expect(screen.getByText("附件")).toBeInTheDocument();
    expect(screen.getByText("分配")).toBeInTheDocument();
    expect(screen.getByText("版本")).toBeInTheDocument();
    expect(screen.getByText("同步状态")).toBeInTheDocument();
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
});
