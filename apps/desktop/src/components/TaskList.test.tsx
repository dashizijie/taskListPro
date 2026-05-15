import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskList } from "./TaskList";

const tasks = [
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
  },
  {
    id: "task-2",
    workspaceId: "ws-desktop",
    title: "检查局域网悬浮状态文案",
    priority: "B",
    status: "todo",
    pinned: false,
    sortIndex: 20,
    assigneeId: null,
    assigneeName: null,
    versionId: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: true,
    updatedAt: "2026-05-14T11:30:00.000Z"
  }
] as const;

describe("TaskList", () => {
  it("shows row quick actions for the selected task", () => {
    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
      />
    );

    expect(screen.getByRole("button", { name: "置顶任务" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "分配任务" })
    ).toBeInTheDocument();
  });

  it("lets the user edit the selected title inline", () => {
    const handleTitleChange = vi.fn();

    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={handleTitleChange}
      />
    );

    const input = screen.getByDisplayValue("交付高密度工作台外壳");
    fireEvent.change(input, {
      target: { value: "交付精修工作台外壳" }
    });

    expect(handleTitleChange).toHaveBeenCalledWith(
      "task-1",
      "交付精修工作台外壳"
    );
  });
});
