import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AssignmentTarget } from "@tasklist/core";
import type { TaskRecord } from "../domain/types";

import { TaskList } from "./TaskList";

const tasks: TaskRecord[] = [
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
];

const assignmentTargets: AssignmentTarget[] = [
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
];

describe("TaskList", () => {
  it("shows row quick actions for the selected task", () => {
    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        onAssignTask={() => {}}
        onClearTaskAssignee={() => {}}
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
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        onAssignTask={() => {}}
        onClearTaskAssignee={() => {}}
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

  it("opens the assignment popover and updates the row after selecting a target", async () => {
    function Harness() {
      const [taskItems, setTaskItems] = useState([...tasks]);

      return (
        <TaskList
          selectedTaskId="task-1"
          tasks={taskItems}
          onOpenDrawer={() => {}}
          onSelect={() => {}}
          onTitleChange={() => {}}
          assignmentTargets={assignmentTargets}
          assignmentDirectoryState="idle"
          onAssignTask={(taskId, target) => {
            setTaskItems((currentTasks) =>
              currentTasks.map((task) =>
                task.id === taskId
                  ? {
                      ...task,
                      assigneeId: target.id,
                      assigneeName: target.name
                    }
                  : task
              )
            );
          }}
          onClearTaskAssignee={() => {}}
        />
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "分配任务" }));

    const popover = screen.getByRole("dialog", { name: "分配任务" });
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

  it("renders compact metadata in the selected small-window row", () => {
    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        onAssignTask={() => {}}
        onClearTaskAssignee={() => {}}
      />
    );

    const selectedRow = screen
      .getByDisplayValue("交付高密度工作台外壳")
      .closest("article");

    expect(selectedRow).not.toBeNull();
    expect(within(selectedRow as HTMLElement).getByText("进行中")).toBeInTheDocument();
    expect(within(selectedRow as HTMLElement).getByText("当前账号")).toBeInTheDocument();
    expect(within(selectedRow as HTMLElement).getByText("v1.0")).toBeInTheDocument();
    expect(within(selectedRow as HTMLElement).getByText("2 个附件")).toBeInTheDocument();
  });

  it("does not trigger row selection when compact actions are clicked", () => {
    const handleSelect = vi.fn();

    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={handleSelect}
        onTitleChange={() => {}}
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        onAssignTask={() => {}}
        onClearTaskAssignee={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "置顶任务" }));
    fireEvent.click(screen.getByRole("button", { name: "更多任务操作" }));

    expect(handleSelect).not.toHaveBeenCalled();
  });

  it("keeps long titles readable in the small-window row layout", () => {
    const longTitle =
      "这是一条很长的桌面端任务标题，用来验证小窗模式下任务行可以换行显示，不会依赖全屏宽度";
    const baseTask = tasks[0];

    if (!baseTask) {
      throw new Error("Expected a seeded desktop task");
    }

    render(
      <TaskList
        selectedTaskId="task-long"
        tasks={[
          {
            ...baseTask,
            id: "task-long",
            title: longTitle
          }
        ]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        onAssignTask={() => {}}
        onClearTaskAssignee={() => {}}
      />
    );

    const input = screen.getByDisplayValue(longTitle);
    const row = input.closest("article");

    expect(row).not.toBeNull();
    expect(row).toHaveClass("task-row--compact");
    expect(input).toHaveClass("task-row__title");
  });
});
