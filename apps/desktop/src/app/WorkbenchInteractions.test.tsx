import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

describe("Workbench interactions", () => {
  it("shows the status hover panel from the workspace corner", () => {
    render(<AppShell />);

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "Workspace context" })
    );

    expect(screen.getByText("Pending mutations")).toBeInTheDocument();
    expect(screen.getByText("Last sync")).toBeInTheDocument();
  });

  it("focuses quick entry when the user presses N outside edit mode", () => {
    render(<AppShell />);

    fireEvent.keyDown(window, { key: "n" });

    expect(screen.getByLabelText("Quick entry")).toHaveFocus();
  });
});
