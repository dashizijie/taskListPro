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
        }}
        onClose={() => {}}
      />
    );

    expect(
      screen.getByRole("complementary", { name: "Task details" })
    ).toBeInTheDocument();
    expect(screen.getByText("Attachments")).toBeInTheDocument();
    expect(screen.getByText("Assignment")).toBeInTheDocument();
    expect(screen.getByText("Version")).toBeInTheDocument();
    expect(screen.getByText("Sync status")).toBeInTheDocument();
  });
});
