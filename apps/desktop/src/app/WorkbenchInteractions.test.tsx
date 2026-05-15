import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

describe("Workbench interactions", () => {
  it("shows the status hover panel from the workspace corner", () => {
    render(<AppShell />);

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "工作区上下文" })
    );

    expect(screen.getByText("待同步变更")).toBeInTheDocument();
    expect(screen.getByText("上次同步")).toBeInTheDocument();
  });

  it("focuses quick entry when the user presses N outside edit mode", () => {
    render(<AppShell />);

    fireEvent.keyDown(window, { key: "n" });

    expect(screen.getByLabelText("快速录入")).toHaveFocus();
  });
});
