import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusCorner } from "./StatusCorner";

describe("StatusCorner", () => {
  it("renders sync detail content on hover", () => {
    render(
      <StatusCorner
        channel="LAN"
        health="warning"
        syncLabel="Offline pending"
        workspaceName="Design Lab"
      />
    );

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "Workspace context" })
    );

    expect(screen.getByText("Pending mutations")).toBeInTheDocument();
    expect(screen.getByText("Connection")).toBeInTheDocument();
  });
});
