import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AssignmentTarget } from "@tasklist/core";

import { AssignmentPopover } from "./AssignmentPopover";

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
  },
  {
    id: "device-1",
    workspaceId: "ws-desktop",
    name: "LAN Host",
    kind: "device",
    source: "cloud",
    clientType: "lan-host",
    online: false,
    lastSeenAt: "2026-05-15T07:20:00.000Z",
    isCurrent: false,
    sortOrder: 30
  }
];

describe("AssignmentPopover", () => {
  it("renders stale hint, current account, clear action, and cached directory targets", () => {
    render(
      <AssignmentPopover
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="stale"
        assigneeId="user-2"
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
      />
    );

    expect(screen.getByText("目录离线，显示上次缓存")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "当前账号" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取消分配" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mina" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "LAN Host" })).toBeInTheDocument();
  });

  it("highlights the currently assigned target", () => {
    render(
      <AssignmentPopover
        assignmentTargets={assignmentTargets}
        assignmentDirectoryState="idle"
        assigneeId="user-2"
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "Mina" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "当前账号" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByRole("button", { name: "取消分配" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });
});
