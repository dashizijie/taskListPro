import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusCorner } from "./StatusCorner";

describe("StatusCorner", () => {
  it("renders sync detail content on hover", () => {
    render(
      <StatusCorner
        workspaceName="设计实验室"
        channel="CLOUD"
        health="healthy"
        syncLabel="已同步"
        syncDetails={{
          pendingMutations: 2,
          lastSyncAt: "2026-05-14T14:05:00.000Z",
          lastSyncError: null
        }}
        lanHostStatus={{ running: false }}
      />
    );

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "工作区上下文" })
    );

    expect(screen.getByText("待同步变更")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("当前通道").nextElementSibling).toHaveTextContent("云端");
  });
});