import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusCorner } from "./StatusCorner";

describe("StatusCorner", () => {
  it("renders sync detail content on hover", () => {
    render(
      <StatusCorner
        workspaceName="Design Lab"
        channel="CLOUD"
        health="healthy"
        syncLabel="已同步"
        syncDetails={{
          pendingMutations: 2,
          lastSyncAt: "2026-05-14T14:05:00.000Z",
          lastSyncError: null
        }}
      />
    );

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "Workspace context" })
    );

    expect(screen.getByText("Pending mutations")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Connection").nextElementSibling).toHaveTextContent("CLOUD");
  });
});
