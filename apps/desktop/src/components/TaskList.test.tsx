import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskList } from "./TaskList";

const tasks = [
  {
    id: "task-1",
    workspaceId: "ws-desktop",
    title: "Ship dense task workbench shell",
    priority: "S",
    status: "doing",
    pinned: true,
    sortIndex: 10,
    assigneeId: "me",
    assigneeName: "Me",
    versionId: "v1-0",
    versionName: "v1.0",
    attachmentCount: 2,
    hasAlert: false,
    updatedAt: "2026-05-14T10:00:00.000Z"
  },
  {
    id: "task-2",
    workspaceId: "ws-desktop",
    title: "Review LAN hover status copy",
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

    expect(screen.getByRole("button", { name: "Pin task" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Assign to me" })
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

    const input = screen.getByDisplayValue("Ship dense task workbench shell");
    fireEvent.change(input, {
      target: { value: "Ship polished workbench shell" }
    });

    expect(handleTitleChange).toHaveBeenCalledWith(
      "task-1",
      "Ship polished workbench shell"
    );
  });
});
